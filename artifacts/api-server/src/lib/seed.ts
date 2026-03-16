import { db, keywordSetsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const DEFAULT_KEYWORDS = [
  "stage",
  "staging",
  "sound",
  "sound system",
  "audio",
  "audiovisual",
  "audio-visual",
  "audio visual",
  "AV",
  "lighting",
  "LED screen",
  "LED wall",
  "projection",
  "projector",
  "video",
  "video production",
  "PA system",
  "public address",
  "microphone",
  "speaker",
  "amplifier",
  "mixing console",
  "rigging",
  "truss",
  "backline",
  "live event",
  "live streaming",
  "concert",
  "performance",
  "broadcast",
  "production",
  "event management",
  "events",
  "entertainment",
  "generator hire",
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
