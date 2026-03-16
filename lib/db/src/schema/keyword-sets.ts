import { pgTable, text, uuid, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const keywordSetsTable = pgTable("keyword_sets", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  keywords: text("keywords").array().notNull().default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertKeywordSetSchema = createInsertSchema(keywordSetsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertKeywordSet = z.infer<typeof insertKeywordSetSchema>;
export type KeywordSet = typeof keywordSetsTable.$inferSelect;
