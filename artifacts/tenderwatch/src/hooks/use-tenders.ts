import { useQueryClient } from "@tanstack/react-query";
import { 
  useListTenders, 
  useUpdateTenderStatus, 
  useTriggerPoll,
  getListTendersQueryKey,
  exportTenders,
  type ListTendersParams,
  type ExportTendersParams
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function useTenders(params?: ListTendersParams) {
  return useListTenders(params, {
    query: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    }
  });
}

export function useUpdateTender() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useUpdateTenderStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/tenders"] });
        toast({
          title: "Status Updated",
          description: "The tender status was successfully updated.",
        });
      },
      onError: (err) => {
        toast({
          title: "Update Failed",
          description: err instanceof Error ? err.message : "An error occurred",
          variant: "destructive",
        });
      }
    }
  });
}

export function usePollTenders() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useTriggerPoll({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: ["/api/tenders"] });
        toast({
          title: "Poll Complete",
          description: `Discovered ${data.newTenders} new, updated ${data.updatedTenders} existing.`,
        });
      },
      onError: (err) => {
        toast({
          title: "Poll Failed",
          description: err instanceof Error ? err.message : "An error occurred",
          variant: "destructive",
        });
      }
    }
  });
}

export function useExportTendersManual() {
  const { toast } = useToast();

  const handleExport = async (params?: ExportTendersParams) => {
    try {
      toast({ title: "Exporting...", description: "Preparing your CSV file." });
      const csvString = await exportTenders(params);
      
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tenderwatch_export_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({
        title: "Export Failed",
        description: err instanceof Error ? err.message : "Failed to download CSV",
        variant: "destructive",
      });
    }
  };

  return handleExport;
}
