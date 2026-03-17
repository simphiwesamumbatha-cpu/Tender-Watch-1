import { db, tendersTable, keywordSetsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { sendNewTenderAlert } from "./email";

const OCDS_BASE_URL = "https://ocds-api.etenders.gov.za";
const MAX_PAGES = 10;
const LOOKBACK_DAYS = 30;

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
}

function buildFirstPageUrl(): string {
  const now = new Date();
  const from = new Date(now.getTime() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const dateFrom = from.toISOString().slice(0, 10);
  const dateTo = now.toISOString().slice(0, 10);
  return `${OCDS_BASE_URL}/api/OCDSReleases?PageNumber=1&PageSize=100&dateFrom=${dateFrom}&dateTo=${dateTo}`;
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
  return keywords.filter((kw) => {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
    return pattern.test(lower);
  });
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
  const sourceUrl =
    tender.documents?.[0]?.url ||
    `https://www.etenders.gov.za/home/TenderOpportunities?type=1`;
  const publishedAt = tender.tenderPeriod?.startDate
    ? new Date(tender.tenderPeriod.startDate)
    : new Date();
  const closingAt = tender.tenderPeriod?.endDate
    ? new Date(tender.tenderPeriod.endDate)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const insertResult = await db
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
    .onConflictDoNothing({ target: tendersTable.tenderNumber })
    .returning();

  if (insertResult.length > 0) {
    try {
      await sendNewTenderAlert(insertResult[0]);
    } catch (emailErr) {
      console.error("Failed to send alert email:", emailErr);
    }
    return { isNew: true, isUpdated: false };
  }

  await db
    .update(tendersTable)
    .set({
      title,
      issuingAuthority,
      sourceUrl,
      publishedAt,
      closingAt,
      rawJson: release,
      keywordsMatched: matched,
    })
    .where(eq(tendersTable.tenderNumber, tenderNumber));

  return { isNew: false, isUpdated: true };
}

async function fetchPage(url: string): Promise<OcdsApiResponse | null> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      console.warn(`OCDS API returned ${response.status} for ${url}`);
      return null;
    }
    return (await response.json()) as OcdsApiResponse;
  } catch (err) {
    console.error(`Failed to fetch ${url}:`, err);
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
    let pageUrl: string | null = buildFirstPageUrl();
    let pageNum = 0;

    while (pageUrl && pageNum < MAX_PAGES) {
      pageNum++;
      console.log(`Polling OCDS page ${pageNum}: ${pageUrl}`);

      const data = await fetchPage(pageUrl);
      if (!data) {
        return {
          newTenders: newCount,
          updatedTenders: updatedCount,
          message: `Poll stopped at page ${pageNum}: API unreachable. ${newCount} new, ${updatedCount} updated so far.`,
        };
      }

      const releases = data.releases || [];
      if (releases.length === 0) break;

      for (const release of releases) {
        const result = await processRelease(release, keywords);
        if (result.isNew) newCount++;
        if (result.isUpdated) updatedCount++;
      }

      const nextLink = data.links?.next;
      if (nextLink && releases.length > 0) {
        pageUrl = nextLink.startsWith("http") ? nextLink : `${OCDS_BASE_URL}${nextLink}`;
      } else {
        pageUrl = null;
      }
    }
  } catch (err) {
    console.error("OCDS poll error:", err);
    return {
      newTenders: newCount,
      updatedTenders: updatedCount,
      message: `Poll error: ${String(err)}. ${newCount} new, ${updatedCount} updated.`,
    };
  }

  return {
    newTenders: newCount,
    updatedTenders: updatedCount,
    message: `Poll complete. ${newCount} new, ${updatedCount} updated.`,
  };
}
