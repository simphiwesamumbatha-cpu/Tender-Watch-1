import { db, keywordSetsTable, tendersTable } from "@workspace/db";
import { sql, inArray } from "drizzle-orm";

const DEFAULT_KEYWORDS = [
  "stage",
  "stage lighting",
  "sound",
  "sound system",
  "sound hire",
  "sound equipment",
  "audio",
  "audiovisual",
  "audio-visual",
  "audio visual",
  "audio equipment",
  "AV equipment",
  "audiovisual equipment",
  "lighting",
  "lighting hire",
  "LED screen",
  "LED wall",
  "projection",
  "projector",
  "PA system",
  "public address",
  "microphone",
  "amplifier",
  "mixing console",
  "rigging",
  "truss",
  "backline",
  "live event",
  "live streaming",
  "concert",
  "generator hire",
  "event equipment",
  "event décor",
  "event decor",
  "décor",
  "draping",
  "marquee",
  "tent hire",
  "DJ equipment",
  "dance floor",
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
    }
  } catch (err) {
    console.error("Failed to seed default keywords:", err);
  }
}
