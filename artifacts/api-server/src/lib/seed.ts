import { db, keywordSetsTable, tendersTable } from "@workspace/db";
import { sql, inArray, eq } from "drizzle-orm";

const REMOVED_BROAD_KEYWORDS = [
  "AV",
  "staging",
  "video",
  "video production",
  "speaker",
  "performance",
  "broadcast",
  "production",
  "event management",
  "events",
  "entertainment",
  "PA system",
  "public address",
  "projector",
  "projection",
  "microphone",
  "amplifier",
  "mixing console",
  "audio",
  "audiovisual",
  "audio-visual",
  "audio visual",
  "audio equipment",
  "AV equipment",
  "audiovisual equipment",
  "lighting",
  "sound equipment",
];

const DEFAULT_KEYWORDS = [
  "stage hire",
  "stage and sound",
  "sound and lighting",
  "stage and lighting",
  "stage construction",
  "stage",
  "stage lighting",
  "sound",
  "sound system",
  "sound hire",
  "sound system hire",
  "lighting hire",
  "LED screen",
  "LED wall",
  "live event",
  "live streaming",
  "concert",
  "generator hire",
  "backline",
  "rigging",
  "truss",
  "event equipment",
  "event hire",
  "event services",
  "entertainment services",
  "event production services",
  "AV services",
  "audio visual services",
  "event tent",
  "event function",
  "event décor",
  "event decor",
  "décor",
  "draping",
  "marquee",
  "tent hire",
  "DJ equipment",
  "dance floor",
  "decorations",
  "ceremony",
  "gala",
  "year-end function",
  "year end function",
  "annual function",
  "catering and entertainment",
  "entertainment and catering",
  "event catering",
];

const DEMO_TENDER_NUMBERS = [
  "GT-AV-2026-018",
  "NW-ENT-2026-051",
  "KZN-SND-2026-099",
  "EC-EVT-2026-205",
  "NT-STR-2026-411",
  "MP-GEN-2026-077",
  "SCM-2026-0342",
];

export async function purgeRemovedKeywordTenders(): Promise<void> {
  try {
    const removed = REMOVED_BROAD_KEYWORDS.map((k) => k.toLowerCase());
    const rows = await db
      .select({ tenderNumber: tendersTable.tenderNumber, keywordsMatched: tendersTable.keywordsMatched })
      .from(tendersTable);

    const toDelete = rows
      .filter((row) => {
        const matched = (row.keywordsMatched ?? []).map((k: string) => k.toLowerCase());
        return matched.length > 0 && matched.every((k) => removed.includes(k));
      })
      .map((row) => row.tenderNumber);

    if (toDelete.length > 0) {
      await db.delete(tendersTable).where(inArray(tendersTable.tenderNumber, toDelete));
      console.log(`Purged ${toDelete.length} tenders matched only by removed broad keywords`);
    }
  } catch (err) {
    console.error("Failed to purge stale keyword tenders:", err);
  }
}

export async function purgeDemoTenders(): Promise<void> {
  try {
    const deleted = await db
      .delete(tendersTable)
      .where(inArray(tendersTable.tenderNumber, DEMO_TENDER_NUMBERS))
      .returning({ tenderNumber: tendersTable.tenderNumber });
    if (deleted.length > 0) {
      console.log(`Purged ${deleted.length} demo tenders from database`);
    }
  } catch (err) {
    console.error("Failed to purge demo tenders:", err);
  }
}

export async function seedDefaultKeywords(): Promise<void> {
  try {
    const existing = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(keywordSetsTable);

    if (existing[0]?.count === 0) {
      await db.insert(keywordSetsTable).values({
        name: "Stage, Sound & AV",
        keywords: DEFAULT_KEYWORDS,
        active: true,
      });
      console.log("Seeded default keyword set: Stage, Sound & AV");
    } else {
      const updated = await db
        .update(keywordSetsTable)
        .set({ keywords: DEFAULT_KEYWORDS, updatedAt: new Date() })
        .where(eq(keywordSetsTable.active, true))
        .returning({ id: keywordSetsTable.id });
      if (updated.length > 0) {
        console.log(
          `Synced active keyword set (id=${updated[0].id}) with ${DEFAULT_KEYWORDS.length} keywords`
        );
      }
    }
  } catch (err) {
    console.error("Failed to seed/sync default keywords:", err);
  }
}
