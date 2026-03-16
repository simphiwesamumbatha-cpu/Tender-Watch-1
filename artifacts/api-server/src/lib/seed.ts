import { db, keywordSetsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const DEFAULT_KEYWORDS = [
  "stage", "staging", "sound", "audio", "lighting", "AV",
  "audiovisual", "audio-visual", "production", "entertainment",
  "events", "event management", "PA system", "public address",
  "rigging", "truss", "LED screen", "projection", "video",
  "backline", "microphone", "speaker", "amplifier", "mixing console",
  "live event", "concert", "performance", "broadcast"
];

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
