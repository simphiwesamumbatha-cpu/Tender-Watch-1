import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, Trash2, ChevronDown, CheckCircle2, FileEdit, Link2, Link2Off } from "lucide-react";
import { Button, Input } from "@/components/ui/core";
import {
  useBid,
  useUpdateBid,
  useAddLineItem,
  useUpdateLineItem,
  useDeleteLineItem,
  computeBidTotals,
  LINE_ITEM_CATEGORIES,
} from "@/hooks/use-bids";
import type { BidLineItem } from "@/hooks/use-bids";
import { useToast } from "@/hooks/use-toast";
import { useListTenders } from "@workspace/api-client-react";

function formatZAR(value: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 2,
  }).format(value);
}

function SummaryRow({
  label,
  value,
  sub,
  bold,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  bold?: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-2 ${highlight ? "mt-2 pt-3 border-t-2 border-primary/40" : "border-b border-border/30"}`}
    >
      <div>
        <span className={`text-sm ${bold ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
          {label}
        </span>
        {sub && <span className="text-xs text-muted-foreground ml-1.5">{sub}</span>}
      </div>
      <span className={`font-mono text-sm ${highlight ? "text-lg font-bold text-primary" : bold ? "font-semibold text-foreground" : "text-foreground"}`}>
        {value}
      </span>
    </div>
  );
}

interface LineItemRowProps {
  item: BidLineItem;
  onUpdate: (itemId: string, data: Partial<BidLineItem>) => void;
  onDelete: (itemId: string) => void;
}

function LineItemRow({ item, onUpdate, onDelete }: LineItemRowProps) {
  const [qty, setQty] = useState(item.quantity);
  const [price, setPrice] = useState(item.unitPrice);
  const [desc, setDesc] = useState(item.description);
  const [cat, setCat] = useState(item.category);

  const amount = parseFloat(qty || "0") * parseFloat(price || "0");

  const saveField = useCallback(
    (field: Partial<BidLineItem>) => {
      onUpdate(item.id, field);
    },
    [item.id, onUpdate],
  );

  return (
    <tr className="border-b border-border/20 hover:bg-muted/10 group">
      {/* Category */}
      <td className="px-2 py-2 w-44">
        <div className="relative">
          <select
            value={cat}
            onChange={(e) => {
              setCat(e.target.value);
              saveField({ category: e.target.value });
            }}
            className="w-full h-8 rounded-lg border border-border bg-input text-foreground text-xs px-2 pr-7 appearance-none focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
          >
            {LINE_ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none" />
        </div>
      </td>
      {/* Description */}
      <td className="px-2 py-2">
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          onBlur={() => saveField({ description: desc })}
          placeholder="Description…"
          className="w-full h-8 rounded-lg border border-border bg-input text-foreground text-sm px-2.5 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
        />
      </td>
      {/* Qty */}
      <td className="px-2 py-2 w-20">
        <input
          type="number"
          min="0"
          step="0.01"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          onBlur={() => saveField({ quantity: qty })}
          className="w-full h-8 rounded-lg border border-border bg-input text-foreground text-sm px-2 text-right focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
        />
      </td>
      {/* Unit Price */}
      <td className="px-2 py-2 w-32">
        <div className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            onBlur={() => saveField({ unitPrice: price })}
            className="w-full h-8 rounded-lg border border-border bg-input text-foreground text-sm pl-5 pr-2 text-right focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </td>
      {/* Amount */}
      <td className="px-3 py-2 w-32 text-right">
        <span className="font-mono text-sm text-foreground">{formatZAR(amount)}</span>
      </td>
      {/* Delete */}
      <td className="px-2 py-2 w-10 text-center">
        <button
          onClick={() => onDelete(item.id)}
          className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all"
          title="Remove row"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
}

interface BidCalculatorProps {
  bidId: string;
}

export default function BidCalculator({ bidId }: BidCalculatorProps) {
  const [, navigate] = useLocation();
  const { data: bid, isLoading, isError } = useBid(bidId);
  const updateBid = useUpdateBid(bidId);
  const addItem = useAddLineItem(bidId);
  const updateItem = useUpdateLineItem(bidId);
  const deleteItem = useDeleteLineItem(bidId);
  const { toast } = useToast();
  const { data: tendersData } = useListTenders({ limit: 100 });
  const tenders = tendersData?.data ?? [];

  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [overhead, setOverhead] = useState("10.00");
  const [markup, setMarkup] = useState("15.00");
  const [includeVat, setIncludeVat] = useState(true);
  const [status, setStatus] = useState<"draft" | "finalized">("draft");
  const [saving, setSaving] = useState(false);
  const [showTenderPicker, setShowTenderPicker] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (bid) {
      setName(bid.name);
      setNotes(bid.notes ?? "");
      setOverhead(bid.overheadPercent);
      setMarkup(bid.markupPercent);
      setIncludeVat(bid.includeVat);
      setStatus(bid.status);
    }
  }, [bid]);

  const saveHeader = useCallback(
    async (fields: Record<string, unknown>) => {
      setSaving(true);
      try {
        await updateBid.mutateAsync(fields as Parameters<typeof updateBid.mutateAsync>[0]);
      } finally {
        setSaving(false);
      }
    },
    [updateBid],
  );

  const debouncedSave = useCallback(
    (fields: Record<string, unknown>) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => saveHeader(fields), 600);
    },
    [saveHeader],
  );

  const handleOverheadChange = (v: string) => {
    setOverhead(v);
    debouncedSave({ overheadPercent: v });
  };

  const handleMarkupChange = (v: string) => {
    setMarkup(v);
    debouncedSave({ markupPercent: v });
  };

  const handleVatToggle = () => {
    const next = !includeVat;
    setIncludeVat(next);
    saveHeader({ includeVat: next });
  };

  const handleStatusToggle = () => {
    const next = status === "draft" ? "finalized" : "draft";
    setStatus(next);
    saveHeader({ status: next });
    toast({ title: next === "finalized" ? "Bid finalized" : "Bid moved back to draft" });
  };

  const handleAddItem = async () => {
    await addItem.mutateAsync({
      category: "Other",
      description: "",
      quantity: "1",
      unitPrice: "0",
      sortOrder: (bid?.lineItems?.length ?? 0),
    });
  };

  const handleUpdateItem = useCallback(
    (itemId: string, data: Partial<BidLineItem>) => {
      updateItem.mutate({ itemId, data });
    },
    [updateItem],
  );

  const handleDeleteItem = useCallback(
    (itemId: string) => {
      deleteItem.mutate(itemId);
    },
    [deleteItem],
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        Loading bid…
      </div>
    );
  }

  if (isError || !bid) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Bid not found.</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/bids")}>
          Back to Bids
        </Button>
      </div>
    );
  }

  const lineItems = bid.lineItems ?? [];
  const totals = computeBidTotals(lineItems, overhead, markup, includeVat);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <button onClick={() => navigate("/bids")} className="flex items-center gap-1 hover:text-foreground transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" />
          Bids
        </button>
        <span>/</span>
        <span className="text-foreground truncate max-w-[200px]">{name || "Untitled"}</span>
        {saving && <span className="text-xs text-muted-foreground ml-2">Saving…</span>}
      </div>

      {/* Header */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex-1 space-y-3">
            {/* Name */}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => saveHeader({ name })}
              placeholder="Bid name…"
              className="w-full text-2xl font-bold bg-transparent border-0 border-b-2 border-transparent focus:border-primary/50 focus:outline-none text-foreground pb-1 transition-colors"
            />
            {/* Notes */}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => saveHeader({ notes })}
              placeholder="Add notes (scope, client contact, special requirements)…"
              rows={2}
              className="w-full rounded-xl border border-border bg-input text-foreground text-sm px-3 py-2 resize-none focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex flex-col items-end gap-3 shrink-0">
            {/* Status */}
            <button
              onClick={handleStatusToggle}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                status === "finalized"
                  ? "bg-green-500/15 text-green-400 hover:bg-green-500/25"
                  : "bg-yellow-500/15 text-yellow-400 hover:bg-yellow-500/25"
              }`}
            >
              {status === "finalized" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <FileEdit className="h-3.5 w-3.5" />}
              {status === "finalized" ? "Finalized" : "Draft"}
            </button>
            {/* Tender Link */}
            <div className="text-right">
              {bid.tender ? (
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground">Linked tender</div>
                  <div className="text-sm font-medium text-foreground">{bid.tender.tenderNumber}</div>
                  <div className="text-xs text-muted-foreground line-clamp-1 max-w-[200px]">{bid.tender.title}</div>
                  <button
                    onClick={() => { saveHeader({ tenderId: null }); }}
                    className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 ml-auto transition-colors"
                  >
                    <Link2Off className="h-3 w-3" /> Unlink
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowTenderPicker((v) => !v)}
                  className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors border border-border/50 rounded-lg px-2 py-1 hover:border-primary/50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Link to tender
                </button>
              )}
              {showTenderPicker && !bid.tender && (
                <div className="mt-2 w-64 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-10 relative">
                  <div className="max-h-56 overflow-y-auto">
                    {tenders.length === 0 ? (
                      <div className="px-3 py-4 text-xs text-muted-foreground text-center">No tenders found</div>
                    ) : (
                      tenders.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => {
                            saveHeader({ tenderId: t.id });
                            setShowTenderPicker(false);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors border-b border-border/20 last:border-0"
                        >
                          <div className="text-xs font-medium text-foreground">{t.tenderNumber}</div>
                          <div className="text-xs text-muted-foreground line-clamp-1">{t.title}</div>
                        </button>
                      ))
                    )}
                  </div>
                  <button
                    onClick={() => setShowTenderPicker(false)}
                    className="w-full text-xs text-muted-foreground py-1.5 border-t border-border/40 hover:bg-muted/30 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main area: line items + summary */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Line Items */}
        <div className="flex-1 glass-panel rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border/30">
            <h2 className="font-semibold text-foreground">Line Items</h2>
            <Button size="sm" onClick={handleAddItem} disabled={addItem.isPending}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Add Item
            </Button>
          </div>

          {lineItems.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-muted-foreground text-sm">No items yet. Click "Add Item" to start building your quote.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-muted/20 border-b border-border/30">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 py-2">
                      Category
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 py-2">
                      Description
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 py-2">
                      Qty
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 py-2">
                      Unit Price
                    </th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 py-2">
                      Amount
                    </th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item) => (
                    <LineItemRow
                      key={item.id}
                      item={item}
                      onUpdate={handleUpdateItem}
                      onDelete={handleDeleteItem}
                    />
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/10 border-t border-border/30">
                    <td colSpan={4} className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Subtotal
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-foreground">
                      {formatZAR(totals.subtotal)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Bottom Add Item */}
          {lineItems.length > 0 && (
            <div className="px-6 py-3 border-t border-border/20">
              <button
                onClick={handleAddItem}
                disabled={addItem.isPending}
                className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1.5 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add another item
              </button>
            </div>
          )}
        </div>

        {/* Summary Panel */}
        <div className="lg:w-72 space-y-4">
          <div className="glass-panel rounded-2xl p-5 space-y-1">
            <h2 className="font-semibold text-foreground mb-3">Summary</h2>

            <SummaryRow label="Subtotal" value={formatZAR(totals.subtotal)} />

            <SummaryRow
              label={`Overhead`}
              sub={`(${overhead}%)`}
              value={`+ ${formatZAR(totals.overhead)}`}
            />

            <SummaryRow
              label="After Overhead"
              value={formatZAR(totals.afterOverhead)}
              bold
            />

            <SummaryRow
              label={`Markup / Profit`}
              sub={`(${markup}%)`}
              value={`+ ${formatZAR(totals.markup)}`}
            />

            <SummaryRow
              label="After Markup"
              value={formatZAR(totals.afterMarkup)}
              bold
            />

            {includeVat && (
              <SummaryRow label="VAT" sub="(15%)" value={`+ ${formatZAR(totals.vat)}`} />
            )}

            <SummaryRow
              label="TOTAL"
              value={formatZAR(totals.total)}
              bold
              highlight
            />
          </div>

          {/* Settings */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Settings</h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Overhead %</label>
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    max="200"
                    step="0.5"
                    value={overhead}
                    onChange={(e) => handleOverheadChange(e.target.value)}
                    className="pr-7 text-right"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                </div>
              </div>

              <div>
                <label className="text-xs text-muted-foreground block mb-1">Markup / Profit %</label>
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    max="500"
                    step="0.5"
                    value={markup}
                    onChange={(e) => handleMarkupChange(e.target.value)}
                    className="pr-7 text-right"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-xs text-muted-foreground">Include VAT (15%)</label>
                <button
                  onClick={handleVatToggle}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    includeVat ? "bg-primary" : "bg-muted"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                      includeVat ? "translate-x-[18px]" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Finalize */}
          <Button
            variant={status === "finalized" ? "outline" : "default"}
            className="w-full"
            onClick={handleStatusToggle}
          >
            {status === "finalized" ? (
              <>
                <FileEdit className="h-4 w-4 mr-2" />
                Move to Draft
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Finalize Bid
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
