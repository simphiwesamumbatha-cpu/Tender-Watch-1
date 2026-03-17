import { Router, type IRouter } from "express";
import { db, bidsTable, bidLineItemsTable, tendersTable } from "@workspace/db";
import { eq, asc, inArray, and } from "drizzle-orm";
import { z } from "zod/v4";

const router: IRouter = Router();

function computeTotal(
  lineItems: Array<{ quantity: string; unitPrice: string }>,
  overheadPercent: string,
  markupPercent: string,
  includeVat: boolean,
): number {
  const subtotal = lineItems.reduce((sum, item) => {
    return sum + parseFloat(item.quantity) * parseFloat(item.unitPrice);
  }, 0);
  const afterOverhead = subtotal * (1 + parseFloat(overheadPercent) / 100);
  const afterMarkup = afterOverhead * (1 + parseFloat(markupPercent) / 100);
  const total = includeVat ? afterMarkup * 1.15 : afterMarkup;
  return Math.round(total * 100) / 100;
}

router.get("/bids", async (_req, res) => {
  try {
    const bids = await db.select().from(bidsTable).orderBy(asc(bidsTable.createdAt));
    if (bids.length === 0) return res.json([]);

    const bidIds = bids.map((b) => b.id);
    const allItems = await db
      .select()
      .from(bidLineItemsTable)
      .where(inArray(bidLineItemsTable.bidId, bidIds));

    const tenderIds = bids.filter((b) => b.tenderId).map((b) => b.tenderId as string);
    const tenders = tenderIds.length
      ? await db.select({ id: tendersTable.id, tenderNumber: tendersTable.tenderNumber, title: tendersTable.title })
          .from(tendersTable)
          .where(inArray(tendersTable.id, tenderIds))
      : [];

    const tenderMap = new Map(tenders.map((t) => [t.id, t]));

    const result = bids.map((bid) => {
      const items = allItems.filter((i) => i.bidId === bid.id);
      return {
        ...bid,
        tender: bid.tenderId ? tenderMap.get(bid.tenderId) ?? null : null,
        total: computeTotal(items, bid.overheadPercent, bid.markupPercent, bid.includeVat),
        lineItemCount: items.length,
      };
    });
    res.json(result);
  } catch {
    res.status(500).json({ error: "Failed to list bids" });
  }
});

router.post("/bids", async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(1),
      tenderId: z.string().uuid().nullish(),
      notes: z.string().nullish(),
      overheadPercent: z.string().default("10.00"),
      markupPercent: z.string().default("15.00"),
      includeVat: z.boolean().default(true),
      status: z.enum(["draft", "finalized"]).default("draft"),
    });
    const body = schema.parse(req.body);
    const [bid] = await db.insert(bidsTable).values(body).returning();
    res.status(201).json({ ...bid, lineItems: [], total: 0, lineItemCount: 0 });
  } catch {
    res.status(400).json({ error: "Invalid bid data" });
  }
});

router.get("/bids/:id", async (req, res) => {
  try {
    const [bid] = await db.select().from(bidsTable).where(eq(bidsTable.id, req.params.id));
    if (!bid) return res.status(404).json({ error: "Bid not found" });

    const lineItems = await db
      .select()
      .from(bidLineItemsTable)
      .where(eq(bidLineItemsTable.bidId, req.params.id))
      .orderBy(asc(bidLineItemsTable.sortOrder), asc(bidLineItemsTable.createdAt));

    let tender = null;
    if (bid.tenderId) {
      const [t] = await db
        .select({ id: tendersTable.id, tenderNumber: tendersTable.tenderNumber, title: tendersTable.title })
        .from(tendersTable)
        .where(eq(tendersTable.id, bid.tenderId));
      tender = t ?? null;
    }

    res.json({
      ...bid,
      tender,
      lineItems,
      total: computeTotal(lineItems, bid.overheadPercent, bid.markupPercent, bid.includeVat),
    });
  } catch {
    res.status(500).json({ error: "Failed to get bid" });
  }
});

router.patch("/bids/:id", async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(1).optional(),
      tenderId: z.string().uuid().nullable().optional(),
      notes: z.string().nullable().optional(),
      overheadPercent: z.string().optional(),
      markupPercent: z.string().optional(),
      includeVat: z.boolean().optional(),
      status: z.enum(["draft", "finalized"]).optional(),
    });
    const body = schema.parse(req.body);
    const [updated] = await db.update(bidsTable).set(body).where(eq(bidsTable.id, req.params.id)).returning();
    if (!updated) return res.status(404).json({ error: "Bid not found" });
    const lineItems = await db.select().from(bidLineItemsTable).where(eq(bidLineItemsTable.bidId, req.params.id));
    res.json({
      ...updated,
      total: computeTotal(lineItems, updated.overheadPercent, updated.markupPercent, updated.includeVat),
    });
  } catch {
    res.status(400).json({ error: "Invalid bid data" });
  }
});

router.delete("/bids/:id", async (req, res) => {
  try {
    const [deleted] = await db.delete(bidsTable).where(eq(bidsTable.id, req.params.id)).returning();
    if (!deleted) return res.status(404).json({ error: "Bid not found" });
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Failed to delete bid" });
  }
});

router.post("/bids/:id/items", async (req, res) => {
  try {
    const schema = z.object({
      category: z.string().default("Other"),
      description: z.string().default(""),
      quantity: z.string().default("1"),
      unitPrice: z.string().default("0"),
      sortOrder: z.number().int().default(0),
    });
    const body = schema.parse(req.body);
    const [item] = await db
      .insert(bidLineItemsTable)
      .values({ ...body, bidId: req.params.id })
      .returning();
    res.status(201).json(item);
  } catch {
    res.status(400).json({ error: "Invalid line item data" });
  }
});

router.patch("/bids/:id/items/:itemId", async (req, res) => {
  try {
    const schema = z.object({
      category: z.string().optional(),
      description: z.string().optional(),
      quantity: z.string().optional(),
      unitPrice: z.string().optional(),
      sortOrder: z.number().int().optional(),
    });
    const body = schema.parse(req.body);
    const [updated] = await db
      .update(bidLineItemsTable)
      .set(body)
      .where(and(eq(bidLineItemsTable.id, req.params.itemId), eq(bidLineItemsTable.bidId, req.params.id)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Line item not found" });
    res.json(updated);
  } catch {
    res.status(400).json({ error: "Invalid line item data" });
  }
});

router.delete("/bids/:id/items/:itemId", async (req, res) => {
  try {
    const [deleted] = await db
      .delete(bidLineItemsTable)
      .where(and(eq(bidLineItemsTable.id, req.params.itemId), eq(bidLineItemsTable.bidId, req.params.id)))
      .returning();
    if (!deleted) return res.status(404).json({ error: "Line item not found" });
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Failed to delete line item" });
  }
});

export default router;
