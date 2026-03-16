import cron from "node-cron";
import { pollTenders } from "./poller";
import { sendDailyDigest } from "./email";

export function startCronJobs(): void {
  cron.schedule("0 */6 * * *", async () => {
    console.log("[CRON] Starting scheduled tender poll...");
    try {
      const result = await pollTenders();
      console.log(`[CRON] Poll complete: ${result.newTenders} new, ${result.updatedTenders} updated`);
    } catch (err) {
      console.error("[CRON] Poll failed:", err);
    }
  });

  cron.schedule("0 7 * * *", async () => {
    console.log("[CRON] Sending daily digest (07:00 SAST)...");
    try {
      await sendDailyDigest();
      console.log("[CRON] Daily digest sent");
    } catch (err) {
      console.error("[CRON] Daily digest failed:", err);
    }
  }, {
    timezone: "Africa/Johannesburg",
  });

  console.log("[CRON] Scheduled: tender poll every 6 hours, daily digest at 07:00 SAST");
}
