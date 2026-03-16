import { Router, type IRouter } from "express";
import { db, tendersTable, tenderStatusEnum } from "@workspace/db";
import { eq, ilike, and, gte, lte, desc, asc, sql, or, type SQL, type Column } from "drizzle-orm";
import {
  ListTendersQueryParams,
  ListTendersResponse,
  UpdateTenderStatusParams,
  UpdateTenderStatusBody,
  UpdateTenderStatusResponse,
  ExportTendersQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

type TenderStatusValue = (typeof tenderStatusEnum.enumValues)[number];

function buildWhereClause(filters: {
  status?: string;
  search?: string;
  issuingAuthority?: string;
  keyword?: string;
  dateFrom?: string | Date;
  dateTo?: string | Date;
}): SQL | undefined {
  const conditions: SQL[] = [];

  if (filters.status) {
    conditions.push(eq(tendersTable.status, filters.status as TenderStatusValue));
  }
  if (filters.search) {
    const searchPattern = `%${filters.search}%`;
    conditions.push(
      or(
        ilike(tendersTable.title, searchPattern),
        ilike(tendersTable.tenderNumber, searchPattern)
      )!
    );
  }
  if (filters.issuingAuthority) {
    conditions.push(ilike(tendersTable.issuingAuthority, `%${filters.issuingAuthority}%`));
  }
  if (filters.keyword) {
    conditions.push(sql`${filters.keyword} = ANY(${tendersTable.keywordsMatched})`);
  }
  if (filters.dateFrom) {
    const fromDate = typeof filters.dateFrom === "string" ? new Date(filters.dateFrom) : filters.dateFrom;
    if (!isNaN(fromDate.getTime())) {
      conditions.push(gte(tendersTable.publishedAt, fromDate));
    }
  }
  if (filters.dateTo) {
    const toDate = typeof filters.dateTo === "string" ? new Date(filters.dateTo) : filters.dateTo;
    if (!isNaN(toDate.getTime())) {
      conditions.push(lte(tendersTable.publishedAt, toDate));
    }
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

const sortColumns: Record<string, Column> = {
  published_at: tendersTable.publishedAt,
  closing_at: tendersTable.closingAt,
  title: tendersTable.title,
  issuing_authority: tendersTable.issuingAuthority,
  status: tendersTable.status,
};

router.get("/tenders", async (req, res): Promise<void> => {
  const parsed = ListTendersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { status, search, issuingAuthority, keyword, dateFrom, dateTo, sortBy, sortOrder, page, limit } = parsed.data;

  const whereClause = buildWhereClause({ status, search, issuingAuthority, keyword, dateFrom, dateTo });
  const sortColumn = sortColumns[sortBy || "published_at"] || tendersTable.publishedAt;
  const orderFn = sortOrder === "asc" ? asc : desc;
  const offset = ((page || 1) - 1) * (limit || 50);

  const [tenders, countResult] = await Promise.all([
    db
      .select()
      .from(tendersTable)
      .where(whereClause)
      .orderBy(orderFn(sortColumn))
      .limit(limit || 50)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(tendersTable)
      .where(whereClause),
  ]);

  const total = countResult[0]?.count || 0;
  const currentPage = page || 1;
  const currentLimit = limit || 50;

  res.json(
    ListTendersResponse.parse({
      data: tenders,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages: Math.ceil(total / currentLimit),
    })
  );
});

router.patch("/tenders/:id", async (req, res): Promise<void> => {
  const params = UpdateTenderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateTenderStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const id = Array.isArray(params.data.id) ? params.data.id[0] : params.data.id;

  const [tender] = await db
    .update(tendersTable)
    .set({ status: body.data.status as TenderStatusValue })
    .where(eq(tendersTable.id, id))
    .returning();

  if (!tender) {
    res.status(404).json({ error: "Tender not found" });
    return;
  }

  res.json(UpdateTenderStatusResponse.parse(tender));
});

router.get("/tenders/export", async (req, res): Promise<void> => {
  const parsed = ExportTendersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { status, search, issuingAuthority, keyword, dateFrom, dateTo } = parsed.data;
  const whereClause = buildWhereClause({ status, search, issuingAuthority, keyword, dateFrom, dateTo });

  const tenders = await db
    .select()
    .from(tendersTable)
    .where(whereClause)
    .orderBy(desc(tendersTable.publishedAt));

  const headers = ["Tender Number", "Title", "Issuing Authority", "Published Date", "Closing Date", "Source URL", "Status", "Keywords Matched"];
  const csvRows = [headers.join(",")];

  for (const t of tenders) {
    const row = [
      `"${t.tenderNumber}"`,
      `"${t.title.replace(/"/g, '""')}"`,
      `"${t.issuingAuthority.replace(/"/g, '""')}"`,
      `"${new Date(t.publishedAt).toISOString().split("T")[0]}"`,
      `"${new Date(t.closingAt).toISOString().split("T")[0]}"`,
      `"${t.sourceUrl}"`,
      `"${t.status}"`,
      `"${t.keywordsMatched.join("; ")}"`,
    ];
    csvRows.push(row.join(","));
  }

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="tenderwatch-export-${new Date().toISOString().split("T")[0]}.csv"`);
  res.send(csvRows.join("\n"));
});

export default router;
