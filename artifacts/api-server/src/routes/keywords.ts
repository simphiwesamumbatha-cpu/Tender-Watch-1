import { Router, type IRouter } from "express";
import { db, keywordSetsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListKeywordSetsResponse,
  CreateKeywordSetBody,
  UpdateKeywordSetParams,
  UpdateKeywordSetBody,
  UpdateKeywordSetResponse,
  DeleteKeywordSetParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/keywords", async (_req, res): Promise<void> => {
  const sets = await db
    .select()
    .from(keywordSetsTable)
    .orderBy(keywordSetsTable.createdAt);

  res.json(ListKeywordSetsResponse.parse(sets));
});

router.post("/keywords", async (req, res): Promise<void> => {
  const parsed = CreateKeywordSetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [set] = await db
    .insert(keywordSetsTable)
    .values(parsed.data)
    .returning();

  res.status(201).json(set);
});

router.patch("/keywords/:id", async (req, res): Promise<void> => {
  const params = UpdateKeywordSetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateKeywordSetBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const id = Array.isArray(params.data.id) ? params.data.id[0] : params.data.id;

  const updateData: Partial<Pick<typeof keywordSetsTable.$inferInsert, "name" | "keywords" | "active">> = {};
  if (body.data.name !== undefined) updateData.name = body.data.name;
  if (body.data.keywords !== undefined) updateData.keywords = body.data.keywords;
  if (body.data.active !== undefined) updateData.active = body.data.active;

  const [set] = await db
    .update(keywordSetsTable)
    .set(updateData)
    .where(eq(keywordSetsTable.id, id))
    .returning();

  if (!set) {
    res.status(404).json({ error: "Keyword set not found" });
    return;
  }

  res.json(UpdateKeywordSetResponse.parse(set));
});

router.delete("/keywords/:id", async (req, res): Promise<void> => {
  const params = DeleteKeywordSetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const id = Array.isArray(params.data.id) ? params.data.id[0] : params.data.id;

  const [set] = await db
    .delete(keywordSetsTable)
    .where(eq(keywordSetsTable.id, id))
    .returning();

  if (!set) {
    res.status(404).json({ error: "Keyword set not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
