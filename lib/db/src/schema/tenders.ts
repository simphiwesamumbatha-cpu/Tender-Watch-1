import { pgTable, text, uuid, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tenderStatusEnum = pgEnum("tender_status", [
  "new",
  "reviewing",
  "bidding",
  "submitted",
  "won",
  "lost",
  "not_bidding",
]);

export const tendersTable = pgTable("tenders", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenderNumber: text("tender_number").notNull().unique(),
  title: text("title").notNull(),
  issuingAuthority: text("issuing_authority").notNull(),
  sourceUrl: text("source_url").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
  closingAt: timestamp("closing_at", { withTimezone: true }).notNull(),
  rawJson: jsonb("raw_json"),
  keywordsMatched: text("keywords_matched").array().notNull().default([]),
  status: tenderStatusEnum("status").notNull().default("new"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTenderSchema = createInsertSchema(tendersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertTender = z.infer<typeof insertTenderSchema>;
export type Tender = typeof tendersTable.$inferSelect;
