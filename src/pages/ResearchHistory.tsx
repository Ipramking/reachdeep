import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Clock, Loader2, Search, X, Pencil, Check, Folder, FolderPlus, FolderOpen, MoreVertical } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { notify } from "@/lib/notify";
import AppLayout from "@/components/AppLayout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface HistoryItem {
  id: string;
  topic: string;
  created_at: string;
  results: any;
  folder: string | null;
}

const ALL_FOLDER = "__all__";
const UNFILED = "__unfiled__";

const ResearchHistory = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [activeFolder, setActiveFolder] = useState<string>(ALL_FOLDER);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  // Tracks folders created by the user that may have no sessions yet.
  const [extraFolders, setExtraFolders] = useState<string[]>([]);
  // When "New folder…" is clicked from a session card, hold its id so we
  // move it into the new folder immediately after creation.
  const [pendingMoveId, setPendingMoveId] = useState<string | null>(null);

  const folders = useMemo(() => {
    const set = new Set<string>();
    history.forEach((h) => h.folder && set.add(h.folder));
    // Merge in empty folders the user created but hasn't populated yet.
    extraFolders.forEach((f) => set.add(f));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [history, extraFolders]);

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = { [ALL_FOLDER]: history.length, [UNFILED]: 0 };
    folders.forEach((f) => (counts[f] = 0));
    history.forEach((h) => {
      if (h.folder) counts[h.folder] = (counts[h.folder] ?? 0) + 1;
      else counts[UNFILED] += 1;
    });
    return counts;
  }, [history, folders]);

  const filteredHistory = useMemo(() => {
    let items = history;
    if (activeFolder === UNFILED) items = items.filter((h) => !h.folder);
    else if (activeFolder !== ALL_FOLDER) items = items.filter((h) => h.folder === activeFolder);
    if (!search.trim()) return items;
    const q = search.trim().toLowerCase();
    return items.filter((item) => item.topic.toLowerCase().includes(q));
  }, [history, search, activeFolder]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("research_sessions")
      .select("id, topic, created_at, results, folder")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (data) setHistory(data);
        if (error) notify.error("Couldn't load history", { description: error.message });
        setLoading(false);
      });
  }, [user]);

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTargetId(id);
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    const { error } = await supabase.from("research_sessions").delete().eq("id", deleteTargetId);
    setDeleting(false);
    if (error) {
      notify.error("Couldn't delete", { description: error.message });
    } else {
      setHistory((prev) => prev.filter((item) => item.id !== deleteTargetId));
      notify.success("Research session removed");
    }
    setDeleteTargetId(null);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const getWordCount = (results: any) => {
    if (!results?.executive_summary) return null;
    const findings = Array.isArray(results.findings) ? results.findings : [];
    const text = [results.executive_summary, ...findings.map((f: any) => f.content)].join(" ");
    const words = text.split(/\s+/).length;
    return `${Math.ceil(words / 200)} min read`;
  };

  const startRename = (id: string, currentTopic: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingId(id);
    setRenameValue(currentTopic);
  };

  const commitRename = async (id: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) { setRenamingId(null); return; }
    const { error } = await supabase
      .from("research_sessions")
      .update({ topic: trimmed })
      .eq("id", id);
    if (error) {
      notify.error("Couldn't rename", { description: error.message });
    } else {
      setHistory((prev) => prev.map((item) => item.id === id ? { ...item, topic: trimmed } : item));
    }
    setRenamingId(null);
  };

  const moveToFolder = async (id: string, folder: string | null) => {
    const { error } = await supabase
      .from("research_sessions")
      .update({ folder })
      .eq("id", id);
    if (error) {
      notify.error("Couldn't move", { description: error.message });
      return;
    }
    setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, folder } : h)));
    notify.success(folder ? `Moved to "${folder}"` : "Removed from folder");
  };

  const createFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;

    // Register folder in extraFolders so it's visible even if empty.
    setExtraFolders((prev) => prev.includes(name) ? prev : [...prev, name]);
    setActiveFolder(name);
    setNewFolderName("");
    setNewFolderOpen(false);

    // If triggered from a session card's "New folder…" menu, move that
    // session into the new folder immediately.
    if (pendingMoveId) {
      await moveToFolder(pendingMoveId, name);
      setPendingMoveId(null);
    } else {
      notify.success(`Folder "${name}" created`, {
        description: "Use the … menu on any session to move it here.",
      });
    }
  };

  const deleteTarget = history.find((h) => h.id === deleteTargetId);

  return (
    <AppLayout>
      <div className="px-5 md:px-8 pt-6 pb-6 max-w-3xl mx-auto w-full">
        <h1 className="text-xl font-display font-bold text-foreground mb-1">History</h1>
        <p className="text-xs text-muted-foreground mb-4">Your past research sessions</p>

        {/* Folder pills */}
        {history.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 mb-3 -mx-1 px-1 [&::-webkit-scrollbar]:hidden snap-x">
            {[
              { id: ALL_FOLDER, label: "All", icon: FolderOpen },
              { id: UNFILED, label: "Unfiled", icon: Folder },
              ...folders.map((f) => ({ id: f, label: f, icon: Folder })),
            ].map(({ id, label, icon: Icon }) => {
              const isActive = activeFolder === id;
              const count = folderCounts[id] ?? 0;
              return (
                <button
                  key={id}
                  onClick={() => setActiveFolder(id)}
                  className={`snap-start shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium transition-all ${
                    isActive
                      ? "gradient-primary text-primary-foreground"
                      : "bg-background/40 border border-border/30 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="truncate max-w-[120px]">{label}</span>
                  <span className={`text-[10px] ${isActive ? "opacity-80" : "opacity-60"}`}>{count}</span>
                </button>
              );
            })}
            <button
              onClick={() => setNewFolderOpen(true)}
              className="snap-start shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs font-medium border border-dashed border-border/40 text-muted-foreground hover:text-foreground hover:border-neon-purple/40 transition-all"
            >
              <FolderPlus className="w-3 h-3" /> New
            </button>
          </div>
        )}

        {/* New folder inline input */}
        {newFolderOpen && (
          <div className="mb-3 flex gap-2">
            <Input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") createFolder();
                if (e.key === "Escape") { setNewFolderOpen(false); setNewFolderName(""); setPendingMoveId(null); }
              }}
              placeholder={pendingMoveId ? "New folder name — session will be moved here" : "Folder name (e.g. School)"}
              className="bg-background/50 border-neon-purple/40 h-9 text-sm"
            />
            <Button onClick={createFolder} disabled={!newFolderName.trim()} className="gradient-primary text-primary-foreground h-9 px-3 text-xs">
              Create
            </Button>
            <Button variant="ghost" onClick={() => { setNewFolderOpen(false); setNewFolderName(""); setPendingMoveId(null); }} className="h-9 px-2 text-xs text-muted-foreground">
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {/* Search */}
        {history.length > 0 && (
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topics..."
              className="bg-background/50 border-border/50 pl-9 pr-9 h-10 text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-5 h-5 animate-spin text-neon-purple" />
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-3">
              <Search className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground mb-1">No research yet</p>
            <p className="text-xs text-muted-foreground/60 mb-4">Start a deep dive and it'll appear here</p>
            <Button onClick={() => navigate("/research")} size="sm" className="gradient-primary text-primary-foreground glow-purple">
              Start Researching
            </Button>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-sm text-muted-foreground">No matches for "{search}"</p>
            <button onClick={() => setSearch("")} className="text-xs text-neon-purple hover:underline mt-1">
              Clear search
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredHistory.map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => renamingId !== item.id && navigate(`/results/${item.id}`)}
                className="glass rounded-2xl p-4 active:scale-[0.98] transition-transform cursor-pointer"
              >
                {/* Title — normal or rename mode */}
                {renamingId === item.id ? (
                  <div className="flex items-center gap-2 mb-1.5" onClick={(e) => e.stopPropagation()}>
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename(item.id);
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      onBlur={() => commitRename(item.id)}
                      className="flex-1 bg-background/60 border border-neon-purple/40 rounded-lg px-2.5 py-1 text-sm font-display font-semibold text-foreground focus:outline-none focus:border-neon-purple"
                    />
                    <button
                      onMouseDown={(e) => { e.preventDefault(); commitRename(item.id); }}
                      className="shrink-0 w-7 h-7 rounded-lg bg-neon-purple/15 flex items-center justify-center text-neon-purple hover:bg-neon-purple/25"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <h3 className="text-sm font-display font-semibold text-foreground truncate mb-1.5">{item.topic}</h3>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>{formatDate(item.created_at)}</span>
                    {getWordCount(item.results) && (
                      <>
                        <span>·</span>
                        <span>{getWordCount(item.results)}</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                    {item.folder && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-muted-foreground mr-1 px-1.5 py-0.5 rounded-md bg-background/40 border border-border/30">
                        <Folder className="w-2.5 h-2.5" /> {item.folder}
                      </span>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-foreground">
                          <MoreVertical className="w-3.5 h-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={(e) => startRename(item.id, item.topic, e as any)}>
                          <Pencil className="w-3.5 h-3.5 mr-2" /> Rename
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Move to folder
                        </DropdownMenuLabel>
                        {folders.length === 0 && (
                          <DropdownMenuItem disabled className="text-xs text-muted-foreground italic">
                            No folders yet
                          </DropdownMenuItem>
                        )}
                        {folders.map((f) => (
                          <DropdownMenuItem
                            key={f}
                            onClick={() => moveToFolder(item.id, f)}
                            className={item.folder === f ? "text-neon-purple" : ""}
                          >
                            <Folder className="w-3.5 h-3.5 mr-2" /> {f}
                            {item.folder === f && <Check className="w-3.5 h-3.5 ml-auto" />}
                          </DropdownMenuItem>
                        ))}
                        {item.folder && (
                          <DropdownMenuItem onClick={() => moveToFolder(item.id, null)}>
                            <X className="w-3.5 h-3.5 mr-2" /> Remove from folder
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => {
                          setPendingMoveId(item.id);
                          setNewFolderOpen(true);
                        }}>
                          <FolderPlus className="w-3.5 h-3.5 mr-2" /> New folder & move here…
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={(e) => handleDeleteClick(item.id, e as any)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <AlertDialogContent className="glass border border-border/40 max-w-[320px] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-display">Delete research?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground line-clamp-1">"{deleteTarget?.topic}"</span>{" "}
              will be permanently deleted. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 sm:justify-start">
            <AlertDialogCancel className="flex-1 rounded-xl border-border/40 bg-secondary/50 text-sm h-10">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="flex-1 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 text-sm h-10"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

export default ResearchHistory;
