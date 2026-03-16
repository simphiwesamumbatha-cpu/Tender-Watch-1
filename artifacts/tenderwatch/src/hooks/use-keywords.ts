import { useQueryClient } from "@tanstack/react-query";
import { 
  useListKeywordSets,
  useCreateKeywordSet,
  useUpdateKeywordSet,
  useDeleteKeywordSet,
  getListKeywordSetsQueryKey
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function useKeywords() {
  return useListKeywordSets();
}

export function useCreateKeyword() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useCreateKeywordSet({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListKeywordSetsQueryKey() });
        toast({ title: "Success", description: "Keyword set created." });
      },
      onError: (err) => {
        toast({
          title: "Error",
          description: err instanceof Error ? err.message : "Failed to create",
          variant: "destructive",
        });
      }
    }
  });
}

export function useUpdateKeyword() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useUpdateKeywordSet({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListKeywordSetsQueryKey() });
        toast({ title: "Success", description: "Keyword set updated." });
      },
      onError: (err) => {
        toast({
          title: "Error",
          description: err instanceof Error ? err.message : "Failed to update",
          variant: "destructive",
        });
      }
    }
  });
}

export function useDeleteKeyword() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useDeleteKeywordSet({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListKeywordSetsQueryKey() });
        toast({ title: "Success", description: "Keyword set deleted." });
      },
      onError: (err) => {
        toast({
          title: "Error",
          description: err instanceof Error ? err.message : "Failed to delete",
          variant: "destructive",
        });
      }
    }
  });
}
