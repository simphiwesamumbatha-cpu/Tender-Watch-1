import { useState } from "react";
import { Plus, Trash2, CheckCircle2, Tags, X, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { useKeywords, useCreateKeyword, useUpdateKeyword, useDeleteKeyword } from "@/hooks/use-keywords";
import { usePollTenders } from "@/hooks/use-tenders";
import { Card, CardHeader, CardTitle, CardContent, Button, Input, Badge } from "@/components/ui/core";
import { cn } from "@/lib/utils";

function KeywordSetCard({
  set,
  onUpdate,
  onDelete,
  isUpdating,
  isDeleting,
}: {
  set: { id: string; name: string; keywords: string[]; active: boolean };
  onUpdate: (id: string, data: { keywords?: string[]; active?: boolean; name?: string }) => void;
  onDelete: (id: string) => void;
  isUpdating: boolean;
  isDeleting: boolean;
}) {
  const [newKeyword, setNewKeyword] = useState("");

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKeyword.trim();
    if (!trimmed) return;

    const keywordsToAdd = trimmed.includes(",")
      ? trimmed.split(",").map(k => k.trim()).filter(Boolean)
      : [trimmed];

    const existing = new Set(set.keywords.map(k => k.toLowerCase()));
    const unique = keywordsToAdd.filter(k => !existing.has(k.toLowerCase()));

    if (unique.length > 0) {
      onUpdate(set.id, { keywords: [...set.keywords, ...unique] });
    }
    setNewKeyword("");
  };

  const handleRemoveKeyword = (keyword: string) => {
    const updated = set.keywords.filter(k => k !== keyword);
    onUpdate(set.id, { keywords: updated });
  };

  return (
    <Card className={cn(
      "transition-all duration-300",
      set.active ? "border-white/10" : "opacity-60 grayscale border-transparent"
    )}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div className="flex items-center gap-3">
          <CardTitle>{set.name}</CardTitle>
          {set.active ? (
            <Badge variant="success" className="gap-1 bg-green-500/10 text-green-400 border border-green-500/20">
              <CheckCircle2 className="w-3 h-3" /> Active
            </Badge>
          ) : (
            <Badge variant="secondary">Inactive</Badge>
          )}
          <span className="text-xs text-muted-foreground">{set.keywords.length} keywords</span>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => onUpdate(set.id, { active: !set.active })}
            disabled={isUpdating}
          >
            {set.active ? "Deactivate" : "Activate"}
          </Button>
          <Button 
            variant="ghost" 
            size="icon"
            className="text-destructive hover:bg-destructive/20 hover:text-destructive"
            onClick={() => {
              if (confirm(`Delete "${set.name}"? This cannot be undone.`)) {
                onDelete(set.id);
              }
            }}
            disabled={isDeleting}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {set.keywords.map((kw) => (
            <Badge
              key={kw}
              variant="outline"
              className="bg-black/40 py-1 pl-3 pr-1.5 text-sm font-medium border-white/10 gap-1 group hover:border-destructive/30 transition-colors"
            >
              {kw}
              <button
                onClick={() => handleRemoveKeyword(kw)}
                disabled={isUpdating}
                className="ml-1 rounded-full p-0.5 hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                title={`Remove "${kw}"`}
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>

        <form onSubmit={handleAddKeyword} className="flex gap-2">
          <Input
            placeholder="Add keyword(s)... (comma-separated)"
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            className="flex-1 h-9 text-sm"
            disabled={isUpdating}
          />
          <Button type="submit" size="sm" className="h-9" disabled={isUpdating || !newKeyword.trim()}>
            <Plus className="w-4 h-4 mr-1" />
            Add
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function Settings() {
  const { data: keywordSets, isLoading } = useKeywords();
  const { mutate: createKeywordSet, isPending: isCreating } = useCreateKeyword();
  const { mutate: updateKeywordSet, isPending: isUpdating } = useUpdateKeyword();
  const { mutate: deleteKeywordSet, isPending: isDeleting } = useDeleteKeyword();

  const [newSetName, setNewSetName] = useState("");
  const [newSetKeywords, setNewSetKeywords] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSetName.trim() || !newSetKeywords.trim()) return;
    
    const keywordsArray = newSetKeywords.split(",").map(k => k.trim()).filter(Boolean);
    createKeywordSet({ data: { name: newSetName, keywords: keywordsArray, active: true } });
    
    setNewSetName("");
    setNewSetKeywords("");
  };

  const handleUpdate = (id: string, data: { keywords?: string[]; active?: boolean; name?: string }) => {
    updateKeywordSet({ id, data });
  };

  const handleDelete = (id: string) => {
    deleteKeywordSet({ id });
  };

  const { mutate: triggerPoll, isPending: isPolling } = usePollTenders();

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pt-4">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Keyword Configuration</h1>
          <p className="text-muted-foreground mt-2">
            Manage the keywords TenderWatch uses to filter government tenders. Click the X on any keyword to remove it, or use the input field below each set to add new ones.
          </p>
        </div>
        <Button onClick={() => triggerPoll()} disabled={isPolling} className="shrink-0">
          <RefreshCw className={cn("w-4 h-4 mr-2", isPolling && "animate-spin")} />
          {isPolling ? "Polling..." : "Poll Now"}
        </Button>
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Tags className="w-5 h-5 text-accent" /> Keyword Sets
        </h2>
        
        {isLoading ? (
          <div className="text-muted-foreground">Loading configurations...</div>
        ) : !keywordSets || keywordSets.length === 0 ? (
          <div className="p-8 text-center bg-white/5 rounded-2xl border border-white/10 text-muted-foreground">
            No keyword sets configured yet. Add your first one below.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {keywordSets.map((set, i) => (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                transition={{ delay: i * 0.1 }}
                key={set.id}
              >
                <KeywordSetCard
                  set={set}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                  isUpdating={isUpdating}
                  isDeleting={isDeleting}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Card className="border-primary/20 bg-gradient-to-br from-card to-card/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <Plus className="w-5 h-5" /> Create New Keyword Set
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="col-span-1">
                <label className="text-sm font-medium text-muted-foreground mb-1 block">Set Name</label>
                <Input 
                  placeholder="e.g. Audio Visual" 
                  value={newSetName}
                  onChange={(e) => setNewSetName(e.target.value)}
                  required
                />
              </div>
              <div className="col-span-1 md:col-span-2">
                <label className="text-sm font-medium text-muted-foreground mb-1 block">Keywords (comma separated)</label>
                <Input 
                  placeholder="stage, sound, PA system, lighting..." 
                  value={newSetKeywords}
                  onChange={(e) => setNewSetKeywords(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={isCreating}>
                {isCreating ? "Creating..." : "Create Set"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
