import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export interface BidTender {
  id: string;
  tenderNumber: string;
  title: string;
}

export interface BidLineItem {
  id: string;
  bidId: string;
  category: string;
  description: string;
  quantity: string;
  unitPrice: string;
  sortOrder: number;
  createdAt: string;
}

export interface Bid {
  id: string;
  tenderId: string | null;
  tender?: BidTender | null;
  name: string;
  notes: string | null;
  overheadPercent: string;
  markupPercent: string;
  includeVat: boolean;
  status: "draft" | "finalized";
  createdAt: string;
  updatedAt: string;
  total: number;
  lineItemCount?: number;
  lineItems?: BidLineItem[];
}

const BASE = "/api";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? res.statusText);
  }
  if (res.status === 204) return null as T;
  return res.json();
}

export const BIDS_KEY = ["/api/bids"] as const;

export function useBids() {
  return useQuery<Bid[]>({
    queryKey: BIDS_KEY,
    queryFn: () => apiFetch<Bid[]>("/bids"),
  });
}

export function useBid(id: string) {
  return useQuery<Bid>({
    queryKey: [...BIDS_KEY, id],
    queryFn: () => apiFetch<Bid>(`/bids/${id}`),
    enabled: !!id,
  });
}

export function useCreateBid() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: Partial<Bid>) =>
      apiFetch<Bid>("/bids", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BIDS_KEY });
    },
    onError: (err) => {
      toast({ title: "Failed to create bid", description: String(err), variant: "destructive" });
    },
  });
}

export function useUpdateBid(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Bid>) =>
      apiFetch<Bid>(`/bids/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BIDS_KEY });
      queryClient.invalidateQueries({ queryKey: [...BIDS_KEY, id] });
    },
  });
}

export function useDeleteBid() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (id: string) => apiFetch<null>(`/bids/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BIDS_KEY });
      toast({ title: "Bid deleted" });
    },
    onError: (err) => {
      toast({ title: "Failed to delete bid", description: String(err), variant: "destructive" });
    },
  });
}

export function useAddLineItem(bidId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<BidLineItem>) =>
      apiFetch<BidLineItem>(`/bids/${bidId}/items`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...BIDS_KEY, bidId] });
    },
  });
}

export function useUpdateLineItem(bidId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: Partial<BidLineItem> }) =>
      apiFetch<BidLineItem>(`/bids/${bidId}/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...BIDS_KEY, bidId] });
    },
  });
}

export function useDeleteLineItem(bidId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) =>
      apiFetch<null>(`/bids/${bidId}/items/${itemId}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...BIDS_KEY, bidId] });
    },
  });
}

export function computeBidTotals(
  lineItems: BidLineItem[],
  overheadPercent: string,
  markupPercent: string,
  includeVat: boolean,
) {
  const subtotal = lineItems.reduce((sum, item) => {
    return sum + parseFloat(item.quantity || "0") * parseFloat(item.unitPrice || "0");
  }, 0);
  const overhead = subtotal * (parseFloat(overheadPercent || "0") / 100);
  const afterOverhead = subtotal + overhead;
  const markup = afterOverhead * (parseFloat(markupPercent || "0") / 100);
  const afterMarkup = afterOverhead + markup;
  const vat = includeVat ? afterMarkup * 0.15 : 0;
  const total = afterMarkup + vat;
  return { subtotal, overhead, afterOverhead, markup, afterMarkup, vat, total };
}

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
