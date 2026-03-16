import { db, tendersTable, keywordSetsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { sendNewTenderAlert } from "./email";

const OCDS_BASE_URL = "https://ocds-api.etenders.gov.za";
const MAX_PAGES = 10;

interface OcdsRelease {
  ocid?: string;
  id?: string;
  tender?: {
    id?: string;
    title?: string;
    description?: string;
    procuringEntity?: {
      name?: string;
    };
    tenderPeriod?: {
      startDate?: string;
      endDate?: string;
    };
    documents?: Array<{
      url?: string;
    }>;
  };
  tag?: string[];
}

interface OcdsApiResponse {
  releases?: OcdsRelease[];
  links?: {
    next?: string;
  };
  next?: string;
}

async function getActiveKeywords(): Promise<string[]> {
  const sets = await db
    .select()
    .from(keywordSetsTable)
    .where(eq(keywordSetsTable.active, true));

  const allKeywords: string[] = [];
  for (const set of sets) {
    if (set.keywords) {
      allKeywords.push(...set.keywords);
    }
  }
  return allKeywords;
}

function matchesKeywords(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase();
  return keywords.filter((kw) => lower.includes(kw.toLowerCase()));
}

async function processRelease(
  release: OcdsRelease,
  keywords: string[]
): Promise<{ isNew: boolean; isUpdated: boolean }> {
  const tender = release.tender;
  if (!tender) return { isNew: false, isUpdated: false };

  const title = tender.title || release.id || "";
  const description = tender.description || "";
  const searchText = `${title} ${description}`;
  const matched = matchesKeywords(searchText, keywords);

  if (matched.length === 0) return { isNew: false, isUpdated: false };

  const tenderNumber = tender.id || release.ocid || `OCDS-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const issuingAuthority = tender.procuringEntity?.name || "Unknown";
  const sourceUrl = tender.documents?.[0]?.url || OCDS_BASE_URL;
  const publishedAt = tender.tenderPeriod?.startDate
    ? new Date(tender.tenderPeriod.startDate)
    : new Date();
  const closingAt = tender.tenderPeriod?.endDate
    ? new Date(tender.tenderPeriod.endDate)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [result] = await db
    .insert(tendersTable)
    .values({
      tenderNumber,
      title,
      issuingAuthority,
      sourceUrl,
      publishedAt,
      closingAt,
      rawJson: release,
      keywordsMatched: matched,
      status: "new",
    })
    .onConflictDoUpdate({
      target: tendersTable.tenderNumber,
      set: {
        title,
        issuingAuthority,
        sourceUrl,
        publishedAt,
        closingAt,
        rawJson: release,
        keywordsMatched: matched,
      },
    })
    .returning({
      id: tendersTable.id,
      createdAt: tendersTable.createdAt,
      updatedAt: tendersTable.updatedAt,
    });

  const isNew = result.createdAt.getTime() === result.updatedAt.getTime();

  if (isNew) {
    const [fullTender] = await db
      .select()
      .from(tendersTable)
      .where(eq(tendersTable.id, result.id))
      .limit(1);

    try {
      await sendNewTenderAlert(fullTender);
    } catch (emailErr) {
      console.error("Failed to send alert email:", emailErr);
    }
  }

  return { isNew, isUpdated: !isNew };
}

async function fetchPage(url: string): Promise<OcdsApiResponse | null> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) return null;
    return (await response.json()) as OcdsApiResponse;
  } catch {
    return null;
  }
}

export async function pollTenders(): Promise<{
  newTenders: number;
  updatedTenders: number;
  message: string;
}> {
  const keywords = await getActiveKeywords();
  if (keywords.length === 0) {
    return { newTenders: 0, updatedTenders: 0, message: "No active keywords configured" };
  }

  let newCount = 0;
  let updatedCount = 0;

  try {
    let pageUrl: string | null = `${OCDS_BASE_URL}/api/v1/releases?page=1&pageSize=100`;
    let pageNum = 0;

    while (pageUrl && pageNum < MAX_PAGES) {
      pageNum++;
      console.log(`Polling OCDS page ${pageNum}: ${pageUrl}`);

      const data = await fetchPage(pageUrl);
      if (!data) {
        console.warn(`Failed to fetch page ${pageNum}, falling back to per-keyword search`);
        const fallbackResult = await pollFallbackApi(keywords);
        return {
          newTenders: newCount + fallbackResult.newTenders,
          updatedTenders: updatedCount + fallbackResult.updatedTenders,
          message: fallbackResult.message,
        };
      }

      const releases = data.releases || [];
      if (releases.length === 0) break;

      for (const release of releases) {
        const result = await processRelease(release, keywords);
        if (result.isNew) newCount++;
        if (result.isUpdated) updatedCount++;
      }

      const nextLink = data.links?.next || data.next;
      if (nextLink && releases.length > 0) {
        pageUrl = nextLink.startsWith("http") ? nextLink : `${OCDS_BASE_URL}${nextLink}`;
      } else {
        pageUrl = null;
      }
    }
  } catch (err) {
    console.error("OCDS API error, trying fallback:", err);
    try {
      const fallbackResult = await pollFallbackApi(keywords);
      return {
        newTenders: newCount + fallbackResult.newTenders,
        updatedTenders: updatedCount + fallbackResult.updatedTenders,
        message: fallbackResult.message,
      };
    } catch {
      return {
        newTenders: newCount,
        updatedTenders: updatedCount,
        message: `Primary and fallback API failed: ${String(err)}`,
      };
    }
  }

  return {
    newTenders: newCount,
    updatedTenders: updatedCount,
    message: `Poll complete. ${newCount} new, ${updatedCount} updated.`,
  };
}

async function pollFallbackApi(keywords: string[]): Promise<{
  newTenders: number;
  updatedTenders: number;
  message: string;
}> {
  let newCount = 0;
  let updatedCount = 0;

  const uniqueKeywords = [...new Set(keywords.map(k => k.toLowerCase()))].slice(0, 5);

  for (const keyword of uniqueKeywords) {
    let pageUrl: string | null = `${OCDS_BASE_URL}/api/v1/releases?search=${encodeURIComponent(keyword)}&page=1&pageSize=20`;
    let pageNum = 0;

    while (pageUrl && pageNum < 3) {
      pageNum++;
      const data = await fetchPage(pageUrl);
      if (!data) break;

      const releases = data.releases || [];
      if (releases.length === 0) break;

      for (const release of releases) {
        const result = await processRelease(release, keywords);
        if (result.isNew) newCount++;
        if (result.isUpdated) updatedCount++;
      }

      const nextLink = data.links?.next || data.next;
      if (nextLink && releases.length > 0) {
        pageUrl = nextLink.startsWith("http") ? nextLink : `${OCDS_BASE_URL}${nextLink}`;
      } else {
        pageUrl = null;
      }
    }
  }

  return {
    newTenders: newCount,
    updatedTenders: updatedCount,
    message: `Fallback poll complete. ${newCount} new, ${updatedCount} updated.`,
  };
}
