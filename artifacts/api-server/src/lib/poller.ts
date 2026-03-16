import { db, tendersTable, keywordSetsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { sendNewTenderAlert } from "./email";

const OCDS_BASE_URL = "https://ocds-api.etenders.gov.za";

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
  let errorMessage = "";

  try {
    const response = await fetch(`${OCDS_BASE_URL}/api/v1/releases?page=1&pageSize=100`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      const fallbackResult = await pollFallbackApi(keywords);
      return fallbackResult;
    }

    const data = await response.json() as { releases?: OcdsRelease[] };
    const releases = data.releases || [];

    for (const release of releases) {
      const tender = release.tender;
      if (!tender) continue;

      const title = tender.title || release.id || "";
      const description = tender.description || "";
      const searchText = `${title} ${description}`;
      const matched = matchesKeywords(searchText, keywords);

      if (matched.length === 0) continue;

      const tenderNumber = tender.id || release.ocid || `OCDS-${Date.now()}`;
      const issuingAuthority = tender.procuringEntity?.name || "Unknown";
      const sourceUrl = tender.documents?.[0]?.url || `${OCDS_BASE_URL}`;
      const publishedAt = tender.tenderPeriod?.startDate
        ? new Date(tender.tenderPeriod.startDate)
        : new Date();
      const closingAt = tender.tenderPeriod?.endDate
        ? new Date(tender.tenderPeriod.endDate)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      const existing = await db
        .select()
        .from(tendersTable)
        .where(eq(tendersTable.tenderNumber, tenderNumber))
        .limit(1);

      if (existing.length > 0) {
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
        updatedCount++;
      } else {
        const [inserted] = await db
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
          .returning();

        newCount++;

        try {
          await sendNewTenderAlert(inserted);
        } catch (emailErr) {
          console.error("Failed to send alert email:", emailErr);
        }
      }
    }
  } catch (err) {
    console.error("OCDS API error, trying fallback:", err);
    try {
      const fallbackResult = await pollFallbackApi(keywords);
      return fallbackResult;
    } catch (fallbackErr) {
      errorMessage = `Primary and fallback API failed: ${String(err)}`;
    }
  }

  return {
    newTenders: newCount,
    updatedTenders: updatedCount,
    message: errorMessage || `Poll complete. ${newCount} new, ${updatedCount} updated.`,
  };
}

async function pollFallbackApi(keywords: string[]): Promise<{
  newTenders: number;
  updatedTenders: number;
  message: string;
}> {
  let newCount = 0;
  let updatedCount = 0;

  try {
    for (const keyword of keywords.slice(0, 5)) {
      const response = await fetch(
        `${OCDS_BASE_URL}/api/v1/releases?search=${encodeURIComponent(keyword)}&page=1&pageSize=20`,
        {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(30000),
        }
      );

      if (!response.ok) continue;

      const data = await response.json() as { releases?: OcdsRelease[] };
      const releases = data.releases || [];

      for (const release of releases) {
        const tender = release.tender;
        if (!tender) continue;

        const title = tender.title || release.id || "";
        const description = tender.description || "";
        const searchText = `${title} ${description}`;
        const matched = matchesKeywords(searchText, keywords);

        if (matched.length === 0) continue;

        const tenderNumber = tender.id || release.ocid || `OCDS-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const issuingAuthority = tender.procuringEntity?.name || "Unknown";
        const sourceUrl = tender.documents?.[0]?.url || OCDS_BASE_URL;
        const publishedAt = tender.tenderPeriod?.startDate
          ? new Date(tender.tenderPeriod.startDate)
          : new Date();
        const closingAt = tender.tenderPeriod?.endDate
          ? new Date(tender.tenderPeriod.endDate)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        const existing = await db
          .select()
          .from(tendersTable)
          .where(eq(tendersTable.tenderNumber, tenderNumber))
          .limit(1);

        if (existing.length > 0) {
          updatedCount++;
        } else {
          const [inserted] = await db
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
            .returning();

          newCount++;

          try {
            await sendNewTenderAlert(inserted);
          } catch (emailErr) {
            console.error("Failed to send alert email:", emailErr);
          }
        }
      }
    }
  } catch (err) {
    console.error("Fallback API error:", err);
  }

  return {
    newTenders: newCount,
    updatedTenders: updatedCount,
    message: `Fallback poll complete. ${newCount} new, ${updatedCount} updated.`,
  };
}
