import { useState } from "react";
import { useLocation } from "wouter";
import { Plus, Calculator, Trash2, FileText, Pencil } from "lucide-react";
import { Button } from "@/components/ui/core";
import { useBids, useCreateBid, useDeleteBid } from "@/hooks/use-bids";

function formatZAR(value: number) {
  return new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", minimumFractionDigits: 2 }).format(value);
}

function StatusPill({ status }: { status: "draft" | "finalized" }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        status === "finalized"
          ? "bg-green-500/15 text-green-400"
          : "bg-yellow-500/15 text-yellow-400"
      }`}
    >
      {status === "finalized" ? "Finalized" : "Draft"}
    </span>
  );
}

export default function BidsPage() {
  const [, navigate] = useLocation();
  const { data: bids = [], isLoading } = useBids();
  const createBid = useCreateBid();
  const deleteBid = useDeleteBid();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleNewBid = async () => {
    const bid = await createBid.mutateAsync({
      name: "Untitled Bid",
      overheadPercent: "10.00",
      markupPercent: "15.00",
      includeVat: true,
      status: "draft",
    });
    navigate(`/bids/${bid.id}`);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this bid? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await deleteBid.mutateAsync(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Bid Calculator</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Create and manage quotes for government tenders
          </p>
        </div>
        <Button onClick={handleNewBid} disabled={createBid.isPending}>
          <Plus className="h-4 w-4 mr-2" />
          New Bid
        </Button>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-muted-foreground">
          Loading bids…
        </div>
      ) : bids.length === 0 ? (
        <div className="glass-panel rounded-2xl p-16 text-center">
          <Calculator className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-foreground mb-2">No bids yet</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Create your first bid to start calculating costs and markup for a tender.
          </p>
          <Button onClick={handleNewBid} disabled={createBid.isPending}>
            <Plus className="h-4 w-4 mr-2" />
            Create First Bid
          </Button>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-6 py-3">
                  Bid Name
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3 hidden sm:table-cell">
                  Linked Tender
                </th>
                <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3">
                  Total (incl. VAT)
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                  Status
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                  Items
                </th>
                <th className="px-4 py-3 w-16" />
              </tr>
            </thead>
            <tbody>
              {bids.map((bid, idx) => {
                const total = bid.total ?? 0;
                return (
                  <tr
                    key={bid.id}
                    className={`cursor-pointer transition-colors hover:bg-muted/30 ${
                      idx !== bids.length - 1 ? "border-b border-border/30" : ""
                    }`}
                    onClick={() => navigate(`/bids/${bid.id}`)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-medium text-foreground">{bid.name}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {new Date(bid.createdAt).toLocaleDateString("en-ZA")}
                      </div>
                    </td>
                    <td className="px-4 py-4 hidden sm:table-cell">
                      {bid.tender ? (
                        <div className="text-sm">
                          <div className="text-foreground">{bid.tender.tenderNumber}</div>
                          <div className="text-xs text-muted-foreground line-clamp-1">{bid.tender.title}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="font-mono font-semibold text-foreground">
                        {formatZAR(total)}
                      </span>
                    </td>
                    <td className="px-4 py-4 hidden md:table-cell">
                      <StatusPill status={bid.status} />
                    </td>
                    <td className="px-4 py-4 hidden md:table-cell text-sm text-muted-foreground">
                      {bid.lineItemCount ?? 0} item{(bid.lineItemCount ?? 0) !== 1 ? "s" : ""}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); navigate(`/bids/${bid.id}`); }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                          title="Edit bid"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(bid.id, e)}
                          disabled={deletingId === bid.id}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Delete bid"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
