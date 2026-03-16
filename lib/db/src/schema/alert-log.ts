import { pgTable, text, uuid, timestamp } from "drizzle-orm/pg-core";
import { tendersTable } from "./tenders";

export const alertLogTable = pgTable("alert_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenderId: uuid("tender_id").references(() => tendersTable.id),
  channel: text("channel").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  deliveryStatus: text("delivery_status").notNull().default("sent"),
});

export type AlertLog = typeof alertLogTable.$inferSelect;
