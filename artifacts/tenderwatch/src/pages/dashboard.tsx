import { useState } from "react";
import { 
  flexRender, 
  getCoreRowModel, 
  useReactTable,
  getPaginationRowModel,
} from "@tanstack/react-table";
import { 
  Search, 
  RefreshCw, 
  Download, 
  ExternalLink, 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  Calendar,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  X,
} from "lucide-react";
import { motion } from "framer-motion";

import { useTenders, useUpdateTender, usePollTenders, useExportTendersManual } from "@/hooks/use-tenders";
import { Card, CardContent, Input, Button, Badge } from "@/components/ui/core";
import { formatDate, isClosingSoon, cn } from "@/lib/utils";
import type { Tender, TenderStatus, ListTendersParams } from "@workspace/api-client-react";

function HighlightedText({ text, keywords }: { text: string; keywords: string[] }) {
  if (!keywords || keywords.length === 0 || !text) return <span>{text}</span>;
  
  const escapedKeywords = keywords.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escapedKeywords.join('|')})`, 'gi');
  const parts = text.split(regex);
  
  return (
    <span>
      {parts.map((part, i) => 
        regex.test(part) ? (
          <span key={i} className="bg-accent/20 text-accent font-semibold px-1 rounded-sm">{part}</span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
}

type SortField = "published_at" | "closing_at" | "title" | "issuing_authority" | "status";

function SortHeader({ label, field, currentSort, currentOrder, onSort }: {
  label: string;
  field: SortField;
  currentSort?: string;
  currentOrder?: string;
  onSort: (field: SortField) => void;
}) {
  const isActive = currentSort === field;
  return (
    <button
      onClick={() => onSort(field)}
      className="flex items-center gap-1 hover:text-foreground transition-colors group"
    >
      {label}
      {isActive ? (
        currentOrder === "asc" ? <ArrowUp className="w-3 h-3 text-primary" /> : <ArrowDown className="w-3 h-3 text-primary" />
      ) : (
        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
      )}
    </button>
  );
}

export default function Dashboard() {
  const [filters, setFilters] = useState<ListTendersParams>({
    page: 1,
    limit: 50,
    sortBy: "published_at",
    sortOrder: "desc"
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data: tendersData, isLoading, isError } = useTenders(filters);
  const { mutate: updateStatus, isPending: isUpdating } = useUpdateTender();
  const { mutate: triggerPoll, isPending: isPolling } = usePollTenders();
  const exportCsv = useExportTendersManual();

  const handleStatusChange = (id: string, newStatus: string) => {
    updateStatus({ id, data: { status: newStatus as TenderStatus } });
  };

  const handleSort = (field: SortField) => {
    setFilters(f => ({
      ...f,
      sortBy: field,
      sortOrder: f.sortBy === field && f.sortOrder === "desc" ? "asc" : "desc",
      page: 1,
    }));
  };

  const hasActiveFilters = Boolean(filters.status || filters.issuingAuthority || filters.keyword || filters.dateFrom || filters.dateTo);

  const clearFilters = () => {
    setFilters(f => ({
      ...f,
      status: undefined,
      search: undefined,
      issuingAuthority: undefined,
      keyword: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      page: 1,
    }));
  };

  const tenders = tendersData?.data || [];
  
  const activeBids = tenders.filter(t => ['bidding', 'submitted', 'reviewing'].includes(t.status)).length;
  const closingSoon = tenders.filter(t => isClosingSoon(t.closingAt) && t.status !== 'won' && t.status !== 'lost' && t.status !== 'not_bidding').length;
  const newToday = tenders.filter(t => {
    const pubDate = new Date(t.publishedAt);
    const today = new Date();
    return pubDate.toDateString() === today.toDateString();
  }).length;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'reviewing': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'bidding': return 'bg-accent/20 text-accent border-accent/30';
      case 'submitted': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      case 'won': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'lost': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'not_bidding': return 'bg-neutral-500/20 text-neutral-400 border-neutral-500/30';
      default: return 'bg-white/10 text-white';
    }
  };

  const columns = [
    {
      accessorKey: "tenderNumber",
      header: "Tender No",
      cell: (info: { getValue: () => string }) => <span className="font-mono text-xs text-muted-foreground">{info.getValue()}</span>
    },
    {
      accessorKey: "title",
      header: () => <SortHeader label="Title" field="title" currentSort={filters.sortBy} currentOrder={filters.sortOrder} onSort={handleSort} />,
      cell: (info: { getValue: () => string; row: { original: Tender } }) => {
        const row = info.row.original;
        return (
          <div className="max-w-[350px]">
            <div className="font-medium text-foreground truncate" title={row.title}>
              <HighlightedText text={row.title} keywords={row.keywordsMatched} />
            </div>
          </div>
        );
      }
    },
    {
      accessorKey: "issuingAuthority",
      header: () => <SortHeader label="Issuing Authority" field="issuing_authority" currentSort={filters.sortBy} currentOrder={filters.sortOrder} onSort={handleSort} />,
      cell: (info: { getValue: () => string }) => (
        <div className="max-w-[200px]">
          <span className="text-sm text-muted-foreground truncate block" title={info.getValue()}>
            {info.getValue()}
          </span>
        </div>
      )
    },
    {
      accessorKey: "publishedAt",
      header: () => <SortHeader label="Published" field="published_at" currentSort={filters.sortBy} currentOrder={filters.sortOrder} onSort={handleSort} />,
      cell: (info: { getValue: () => string }) => <span className="text-sm">{formatDate(info.getValue())}</span>
    },
    {
      accessorKey: "closingAt",
      header: () => <SortHeader label="Closing" field="closing_at" currentSort={filters.sortBy} currentOrder={filters.sortOrder} onSort={handleSort} />,
      cell: (info: { getValue: () => string }) => {
        const val = info.getValue();
        const soon = isClosingSoon(val);
        return (
          <div className="flex flex-col gap-1">
            <span className={cn("text-sm", soon ? "text-destructive font-bold" : "")}>
              {formatDate(val)}
            </span>
            {soon && (
              <Badge className="bg-destructive/20 text-destructive border border-destructive/30 text-[10px] px-1.5 py-0 w-fit gap-1">
                <AlertCircle className="w-3 h-3" /> Urgent
              </Badge>
            )}
          </div>
        );
      }
    },
    {
      id: "sourceUrl",
      header: "Link",
      cell: (info: { row: { original: Tender } }) => (
        <a 
          href={info.row.original.sourceUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className="p-2 inline-flex hover:bg-muted/50 rounded-lg text-muted-foreground hover:text-primary transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      )
    },
    {
      accessorKey: "status",
      header: () => <SortHeader label="Status" field="status" currentSort={filters.sortBy} currentOrder={filters.sortOrder} onSort={handleSort} />,
      cell: (info: { getValue: () => string; row: { original: Tender } }) => {
        const status = info.getValue();
        return (
          <select
            value={status}
            onChange={(e) => handleStatusChange(info.row.original.id, e.target.value)}
            disabled={isUpdating}
            className={cn(
              "text-sm font-semibold rounded-lg px-2 py-1.5 outline-none appearance-none cursor-pointer border transition-colors",
              getStatusColor(status),
              isUpdating ? "opacity-50 cursor-not-allowed" : ""
            )}
          >
            <option value="new" className="bg-background text-foreground">New</option>
            <option value="reviewing" className="bg-background text-foreground">Reviewing</option>
            <option value="bidding" className="bg-background text-foreground">Bidding</option>
            <option value="submitted" className="bg-background text-foreground">Submitted</option>
            <option value="won" className="bg-background text-foreground">Won</option>
            <option value="lost" className="bg-background text-foreground">Lost</option>
            <option value="not_bidding" className="bg-background text-foreground">Not Bidding</option>
          </select>
        );
      }
    }
  ];

  const table = useReactTable({
    data: tenders,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Stats Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="bg-gradient-to-br from-card to-background border-t-primary/20">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Displayed</p>
                <h3 className="text-3xl font-display font-bold text-foreground mt-1">{tendersData?.total || 0}</h3>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="bg-gradient-to-br from-card to-background border-t-destructive/20">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-destructive/10 rounded-2xl text-destructive">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Closing Soon</p>
                <h3 className="text-3xl font-display font-bold text-foreground mt-1">{closingSoon}</h3>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="bg-gradient-to-br from-card to-background border-t-blue-500/20">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-400">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">New Today</p>
                <h3 className="text-3xl font-display font-bold text-foreground mt-1">{newToday}</h3>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card className="bg-gradient-to-br from-card to-background border-t-accent/20">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="p-3 bg-accent/10 rounded-2xl text-accent">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Bids</p>
                <h3 className="text-3xl font-display font-bold text-foreground mt-1">{activeBids}</h3>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Toolbar & Table */}
      <Card className="overflow-hidden border-border/40">
        <div className="p-4 border-b border-border/40 bg-muted/20 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-1 flex-col sm:flex-row gap-3">
              <div className="relative max-w-xs w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Search tenders..." 
                  className="pl-9 w-full"
                  value={filters.search || ""}
                  onChange={e => setFilters(f => ({ ...f, search: e.target.value || undefined, page: 1 }))}
                />
              </div>
              <select
                value={filters.status || ""}
                onChange={e => setFilters(f => ({ ...f, status: (e.target.value || undefined) as ListTendersParams["status"], page: 1 }))}
                className="bg-input border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none h-10 min-w-[140px]"
              >
                <option value="">All Statuses</option>
                <option value="new">New</option>
                <option value="reviewing">Reviewing</option>
                <option value="bidding">Bidding</option>
                <option value="submitted">Submitted</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
                <option value="not_bidding">Not Bidding</option>
              </select>
              <Button 
                variant="outline" 
                size="sm" 
                className={cn("h-10", showFilters && "border-primary text-primary")}
                onClick={() => setShowFilters(s => !s)}
              >
                <Filter className="w-4 h-4 mr-2" />
                Filters
                {hasActiveFilters && (
                  <span className="ml-2 w-2 h-2 bg-primary rounded-full" />
                )}
              </Button>
            </div>
            
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => exportCsv(filters)}>
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
              <Button onClick={() => triggerPoll()} disabled={isPolling}>
                <RefreshCw className={cn("w-4 h-4 mr-2", isPolling && "animate-spin")} />
                {isPolling ? "Polling..." : "Poll Now"}
              </Button>
            </div>
          </div>

          {showFilters && (
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3 pt-2 border-t border-border/40 flex-wrap">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Issuing Authority</label>
                <Input 
                  placeholder="e.g. Department of..." 
                  className="w-full sm:w-56 h-9 text-sm"
                  value={filters.issuingAuthority || ""}
                  onChange={e => setFilters(f => ({ ...f, issuingAuthority: e.target.value || undefined, page: 1 }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Keyword</label>
                <Input 
                  placeholder="e.g. stage, lighting..." 
                  className="w-full sm:w-44 h-9 text-sm"
                  value={filters.keyword || ""}
                  onChange={e => setFilters(f => ({ ...f, keyword: e.target.value || undefined, page: 1 }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Published From</label>
                <Input 
                  type="date"
                  className="w-full sm:w-44 h-9 text-sm"
                  value={filters.dateFrom || ""}
                  onChange={e => setFilters(f => ({ ...f, dateFrom: e.target.value || undefined, page: 1 }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Published To</label>
                <Input 
                  type="date"
                  className="w-full sm:w-44 h-9 text-sm"
                  value={filters.dateTo || ""}
                  onChange={e => setFilters(f => ({ ...f, dateTo: e.target.value || undefined, page: 1 }))}
                />
              </div>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" className="h-9 text-muted-foreground hover:text-foreground" onClick={clearFilters}>
                  <X className="w-3 h-3 mr-1" />
                  Clear All
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center p-12 text-muted-foreground">
              <RefreshCw className="w-8 h-8 animate-spin mb-4 text-primary" />
              <p>Loading tenders...</p>
            </div>
          ) : isError ? (
            <div className="p-12 text-center text-destructive">
              Failed to load tenders. Please try again.
            </div>
          ) : tenders.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-16 text-center">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold">No tenders found</h3>
              <p className="text-muted-foreground mt-2 max-w-md">Try adjusting your filters or triggering a manual poll to fetch the latest data from the National Treasury.</p>
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-muted/30 text-muted-foreground border-b border-border/40">
                {table.getHeaderGroups().map(headerGroup => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <th key={header.id} className="px-6 py-4 font-semibold tracking-wider">
                        {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-border/40">
                {table.getRowModel().rows.map(row => (
                  <tr key={row.id} className="hover:bg-muted/20 transition-colors group">
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className="px-6 py-4 align-top">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        
        {tendersData && tendersData.totalPages > 1 && (
          <div className="p-4 border-t border-border/40 flex items-center justify-between text-sm text-muted-foreground bg-muted/20">
            <div>
              Showing page {tendersData.page} of {tendersData.totalPages} ({tendersData.total} total)
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setFilters(f => ({ ...f, page: Math.max(1, (f.page || 1) - 1) }))}
                disabled={filters.page === 1}
              >
                Previous
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setFilters(f => ({ ...f, page: Math.min(tendersData.totalPages, (f.page || 1) + 1) }))}
                disabled={filters.page === tendersData.totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
