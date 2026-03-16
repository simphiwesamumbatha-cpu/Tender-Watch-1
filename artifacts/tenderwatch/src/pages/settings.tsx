import { useState } from "react";
import { Plus, Trash2, CheckCircle2, Save, Tags } from "lucide-react";
import { motion } from "framer-motion";
import { useKeywords, useCreateKeyword, useUpdateKeyword, useDeleteKeyword } from "@/hooks/use-keywords";
import { Card, CardHeader, CardTitle, CardContent, Button, Input, Badge } from "@/components/ui/core";
import { cn } from "@/lib/utils";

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

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pt-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Keyword Configuration</h1>
        <p className="text-muted-foreground mt-2">
          Manage the exact keywords TenderWatch uses to filter government tenders from the National Treasury.
        </p>
      </div>

      <Card className="border-primary/20 bg-gradient-to-br from-card to-card/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <Plus className="w-5 h-5" /> Add New Keyword Set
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

      <div className="space-y-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Tags className="w-5 h-5 text-accent" /> Active Keyword Sets
        </h2>
        
        {isLoading ? (
          <div className="text-muted-foreground">Loading configurations...</div>
        ) : !keywordSets || keywordSets.length === 0 ? (
          <div className="p-8 text-center bg-white/5 rounded-2xl border border-white/10 text-muted-foreground">
            No keyword sets configured yet. Add your first one above.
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
                    </div>
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => updateKeywordSet({ id: set.id, data: { active: !set.active } })}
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
                            deleteKeywordSet({ id: set.id });
                          }
                        }}
                        disabled={isDeleting}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {set.keywords.map((kw, idx) => (
                        <Badge key={idx} variant="outline" className="bg-black/40 py-1 px-3 text-sm font-medium border-white/10">
                          {kw}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
