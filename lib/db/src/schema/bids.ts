import { pgTable, text, uuid, timestamp, boolean, numeric, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tendersTable } from "./tenders";

export const bidStatusEnum = pgEnum("bid_status", [
  "draft",
  "finalized",
]);

export const LINE_ITEM_CATEGORIES = [
  "Stage & Rigging",
  "Sound & Audio",
  "Lighting",
  "LED & AV",
  "Power & Generators",
  "Transport & Logistics",
  "Labour & Crew",
  "Décor & Draping",
  "Subcontractors",
  "Consumables",
  "Other",
] as const;

export const bidsTable = pgTable("bids", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenderId: uuid("tender_id").references(() => tendersTable.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  notes: text("notes"),
  overheadPercent: numeric("overhead_percent", { precision: 5, scale: 2 }).notNull().default("10.00"),
  markupPercent: numeric("markup_percent", { precision: 5, scale: 2 }).notNull().default("15.00"),
  includeVat: boolean("include_vat").notNull().default(true),
  status: bidStatusEnum("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const bidLineItemsTable = pgTable("bid_line_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  bidId: uuid("bid_id").notNull().references(() => bidsTable.id, { onDelete: "cascade" }),
  category: text("category").notNull().default("Other"),
  description: text("description").notNull().default(""),
  quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull().default("1"),
  unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull().default("0"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBidSchema = createInsertSchema(bidsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBid = z.infer<typeof insertBidSchema>;
export type Bid = typeof bidsTable.$inferSelect;

export const insertBidLineItemSchema = createInsertSchema(bidLineItemsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertBidLineItem = z.infer<typeof insertBidLineItemSchema>;
export type BidLineItem = typeof bidLineItemsTable.$inferSelect;
