import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Plus, Trash2, GripVertical, Loader2, Send, Pencil } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence, Reorder, useDragControls } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { invokeFn } from "@/lib/invokeFn";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notify";
import AppLayout from "@/components/AppLayout";
import { useAccess } from "@/hooks/useAccess";
import UpgradeModal from "@/components/UpgradeModal";
import ResearchGeneratingOverlay from "@/components/ResearchGeneratingOverlay";
import { PageLoader } from "@/components/SkeletonCard";
import { useNotifications } from "@/hooks/useNotifications";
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

interface OutlineSection {
  id: string;
  title: string;
  description: string;
}

/* ── Single outline item — only the grip handle initiates drag ── */
interface OutlineItemProps {
  section: OutlineSection;
  index: number;
  editing: boolean;
  onEditToggle: () => void;
  onRemove: () => void;
  onUpdate: (field: "title" | "description", value: string) => void;
  onDoneEditing: () => void;
}

function OutlineItem({ section, index, editing, onEditToggle, onRemove, onUpdate, onDoneEditing }: OutlineItemProps) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={section}
      dragListener={false}
      dragControls={controls}
      style={{ listStyle: "none" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -50 }}
        transition={{ delay: index * 0.05 }}
        className="glass rounded-xl p-3 mb-2.5"
      >
        <div className="flex items-start gap-2">
          <button
            type="button"
            aria-label="Drag to reorder"
            onPointerDown={(e) => {
              e.preventDefault();
              controls.start(e);
            }}
            className="pt-1 -ml-0.5 px-1 cursor-grab active:cursor-grabbing text-muted-foreground/40 hover:text-muted-foreground touch-none select-none"
            style={{ touchAction: "none" }}
          >
            <GripVertical className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="space-y-2">
                <Input
                  value={section.title}
                  onChange={(e) => onUpdate("title", e.target.value)}
                  className="bg-background/50 border-border/50 h-8 text-sm font-semibold"
                  autoFocus
                />
                <Textarea
                  value={section.description}
                  onChange={(e) => onUpdate("description", e.target.value)}
                  className="bg-background/50 border-border/50 text-xs min-h-[60px] resize-none"
                />
                <Button size="sm" variant="ghost" onClick={onDoneEditing} className="text-xs h-7">
                  Done
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-neon-purple">{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="text-sm font-display font-semibold text-foreground truncate">{section.title}</h3>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{section.description}</p>
              </>
            )}
          </div>
          <div className="flex gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={onEditToggle}
              className="w-7 h-7 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onRemove}
              className="w-7 h-7 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </motion.div>
    </Reorder.Item>
  );
}

const ResearchOutline = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const [sections, setSections] = useState<OutlineSection[]>([]);
  const [topic, setTopic] = useState("");
  const [attachments, setAttachments] = useState<{ url: string; type: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [followUp, setFollowUp] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<"research" | "chat">("research");
  const { canResearch, canChat, trackUsage, refresh: refreshAccess } = useAccess();
  const { notifyResearchComplete, requestPermission } = useNotifications();
  const [genError, setGenError] = useState<string | null>(null);
  const dataLoadedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Preserve the `depth` chosen at creation time so auto-save / generation
  // updates don't silently drop it from the stored outline.
  const depthRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("research_sessions")
      .select("topic, outline")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        if (data) {
          setTopic(data.topic);
          const outline = data.outline as any;
          if (outline?.depth) depthRef.current = outline.depth;
          if (outline?.attachments) setAttachments(outline.attachments);
          if (outline?.sections) {
            setSections(
              outline.sections.map((s: any, i: number) => ({
                id: `section-${i}`,
                title: s.title,
                description: s.description,
              }))
            );
          }
        }
        setLoading(false);
        // Allow mutations to mark dirty only after initial data has been applied.
        dataLoadedRef.current = true;
      });
  }, [id]);

  const persistOutline = useCallback(async (sectionsToSave: OutlineSection[]) => {
    if (!id) return;
    setAutoSaving(true);
    const outline = {
      sections: sectionsToSave.map((s) => ({ title: s.title, description: s.description })),
      attachments,
      ...(depthRef.current ? { depth: depthRef.current } : {}),
    };
    const { error } = await supabase.from("research_sessions").update({ outline }).eq("id", id);
    setAutoSaving(false);
    if (!error) {
      setIsDirty(false);
      setLastSavedAt(new Date());
    }
  }, [id, attachments]);

  // Auto-save: debounce 800ms after last change
  useEffect(() => {
    if (!isDirty || !dataLoadedRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => persistOutline(sections), 800);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [sections, isDirty, persistOutline]);

  const markDirty = () => {
    if (dataLoadedRef.current) setIsDirty(true);
  };

  const handleBack = async () => {
    // If pending changes, flush before leaving (auto-save)
    if (isDirty && saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      await persistOutline(sections);
    }
    navigate(-1);
  };

  const saveStatus = autoSaving
    ? "Saving…"
    : isDirty
    ? "Unsaved"
    : lastSavedAt
    ? "Saved"
    : "";

  const addSection = () => {
    const newSection: OutlineSection = {
      id: `section-${Date.now()}`,
      title: "New Section",
      description: "Describe what this section should cover...",
    };
    setSections((prev) => [...prev, newSection]);
    setEditingId(newSection.id);
    markDirty();
  };

  const removeSection = (sectionId: string) => {
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
    markDirty();
  };

  const updateSection = (sectionId: string, field: "title" | "description", value: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, [field]: value } : s))
    );
    markDirty();
  };

  const handleReorder = (newOrder: OutlineSection[]) => {
    setSections(newOrder);
    markDirty();
  };

  const handleFollowUp = async () => {
    if (!followUp.trim() || !user) return;
    setGenerating(true);
    try {
      const data = await invokeFn<any>("research-outline", {
        topic: `${topic}. Additional instructions: ${followUp.trim()}. Current sections: ${sections.map((s) => s.title).join(", ")}`,
        provider: "claude",
      });
      if (data?.sections) {
        setSections(
          data.sections.map((s: any, i: number) => ({
            id: `section-${Date.now()}-${i}`,
            title: s.title,
            description: s.description,
          }))
        );
        notify.success("Outline updated", { description: "Sections have been regenerated." });
        setIsDirty(false);
      }
      setFollowUp("");
    } catch (err: any) {
      notify.error("Outline refresh failed", { description: err.message });
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateResearch = async () => {
    if (!id || !user || sections.length === 0) return;

    if (!canResearch) {
      setUpgradeReason("research");
      setUpgradeOpen(true);
      return;
    }

    setGenerating(true);
    setGenError(null);

    // Ask for notification permission the first time (non-blocking)
    requestPermission();

    try {
      const outline = {
        sections: sections.map((s) => ({ title: s.title, description: s.description })),
        attachments,
        ...(depthRef.current ? { depth: depthRef.current } : {}),
      };

      await supabase.from("research_sessions").update({ outline }).eq("id", id);

      const data = await invokeFn<any>("research", {
        topic, outline, attachments, provider: "claude",
      });

      // Strip internal metadata from the stored results blob — those values
      // are persisted in dedicated columns (input_tokens, output_tokens, cost_usd).
      const { _meta: meta = {}, ...resultsPayload } = data ?? {};

      // Retry the PATCH up to 3× — ERR_CONNECTION_RESET can happen after a
      // long AI call when the idle TCP connection is reset by the network.
      let saveError: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await new Promise((r) => setTimeout(r, 1000 * attempt));
        const { error } = await supabase
          .from("research_sessions")
          .update({
            results: resultsPayload,
            sources: resultsPayload.sources,
            input_tokens:  (meta as any).input_tokens  ?? 0,
            output_tokens: (meta as any).output_tokens ?? 0,
            cost_usd:      (meta as any).cost_usd      ?? 0,
          })
          .eq("id", id);
        if (!error) { saveError = null; break; }
        saveError = error;
      }
      if (saveError) throw saveError;

      // Track one research usage
      await trackUsage("research");

      // Fire notification (best-effort — works if app is backgrounded)
      notifyResearchComplete(topic, id);

      setIsDirty(false);
      navigate(`/results/${id}`);
    } catch (err: any) {
      setGenError(err.message ?? "Something went wrong. Please try again.");
      // Keep generating=true so the overlay stays visible (error state)
    }
    // Note: setGenerating(false) only called on error so user retries via overlay
  };

  const mobileHeader = (
    <div className="flex items-center gap-3 flex-1 min-w-0">
      <Button variant="ghost" size="icon" onClick={handleBack} className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px] shrink-0 -ml-2">
        <ArrowLeft className="w-5 h-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-display font-bold text-foreground truncate">{topic}</p>
        <p className="text-[10px] text-muted-foreground">
          Outline · {sections.length} sections
          {saveStatus && (
            <span className={`ml-1 ${autoSaving ? "text-neon-purple" : isDirty ? "text-amber-500" : "text-emerald-500/80"}`}>
              · {saveStatus}
            </span>
          )}
        </p>
      </div>
    </div>
  );

  if (loading) {
    return <AppLayout><PageLoader /></AppLayout>;
  }

  return (
    <AppLayout mobileHeader={mobileHeader}>
      <div className="px-4 md:px-8 pt-2 md:pt-6 pb-6 flex flex-col max-w-3xl mx-auto w-full" style={{ minHeight: "calc(100dvh - 57px)" }}>
        {/* Desktop header */}
        <div className="hidden md:flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={handleBack} className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px] shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-display font-bold text-foreground truncate">{topic}</h1>
            <div className="flex items-center gap-1.5">
              <p className="text-xs text-muted-foreground">Research outline · {sections.length} sections</p>
              {saveStatus && (
                <span className={`text-[10px] font-medium ${autoSaving ? "text-neon-purple" : isDirty ? "text-amber-500" : "text-emerald-500/80"}`}>
                  · {saveStatus}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sections list */}
        <div className="flex-1 overflow-y-auto space-y-2.5 mb-4">
          <Reorder.Group axis="y" values={sections} onReorder={handleReorder} style={{ listStyle: "none", padding: 0, margin: 0 }}>
            <AnimatePresence>
              {sections.map((section, i) => (
                <OutlineItem
                  key={section.id}
                  section={section}
                  index={i}
                  editing={editingId === section.id}
                  onEditToggle={() => setEditingId(editingId === section.id ? null : section.id)}
                  onRemove={() => removeSection(section.id)}
                  onUpdate={(field, value) => updateSection(section.id, field, value)}
                  onDoneEditing={() => setEditingId(null)}
                />
              ))}
            </AnimatePresence>
          </Reorder.Group>

          <Button
            variant="ghost"
            onClick={addSection}
            className="w-full border border-dashed border-border/50 text-muted-foreground hover:text-foreground hover:border-neon-purple/30 text-xs h-10 rounded-xl"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Add Section
          </Button>
        </div>

        {/* Follow-up input */}
        <div className="glass rounded-2xl p-3 flex items-end gap-2 mb-3">
          <Textarea
            placeholder="Modify outline... e.g. 'Add case studies in Africa'"
            value={followUp}
            onChange={(e) => setFollowUp(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleFollowUp();
              }
            }}
            rows={1}
            className="bg-transparent border-none text-foreground text-sm placeholder:text-muted-foreground/50 resize-none min-h-[40px] max-h-[80px] focus-visible:ring-0 py-2.5"
            disabled={generating}
          />
          <Button
            size="icon"
            onClick={handleFollowUp}
            disabled={!followUp.trim() || generating}
            className="shrink-0 rounded-full w-10 h-10 text-muted-foreground hover:text-neon-purple disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>

        {/* Generate button */}
        <Button
          onClick={handleGenerateResearch}
          disabled={generating || sections.length === 0}
          className="w-full gradient-primary text-primary-foreground glow-purple h-12 text-sm font-display font-semibold rounded-2xl disabled:opacity-50"
        >
          Generate Full Research
        </Button>
      </div>

      {/* Generating overlay — progress + skeleton + error recovery */}
      <ResearchGeneratingOverlay
        topic={topic}
        visible={generating}
        error={genError}
        onRetry={() => {
          setGenError(null);
          setGenerating(false);
          // Small delay so state resets before re-trigger
          setTimeout(handleGenerateResearch, 50);
        }}
      />

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        onUnlocked={refreshAccess}
        reason={upgradeReason}
      />

      {/* Unsaved changes / leave dialog */}
      <AlertDialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <AlertDialogContent className="glass border border-border/40 max-w-[320px] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-display">Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              You've made changes to the outline. They'll be lost if you go back now.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 sm:justify-start">
            <AlertDialogCancel className="flex-1 rounded-xl border-border/40 bg-secondary/50 text-sm h-10">
              Stay
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => navigate(-1)}
              className="flex-1 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 text-sm h-10"
            >
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

export default ResearchOutline;
