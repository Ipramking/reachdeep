import { useState, useCallback, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Mic, MicOff, Loader2, Send, Plus, Image,
  Camera, FileText, X, RefreshCw, AlertCircle, Flame, Zap, BookOpen,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { invokeFn } from "@/lib/invokeFn";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notify";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import AppLayout from "@/components/AppLayout";
import { useAccess } from "@/hooks/useAccess";
import UpgradeModal from "@/components/UpgradeModal";
import OnboardingOverlay from "@/components/OnboardingOverlay";
import ResearchTemplates, { ResearchTemplate } from "@/components/ResearchTemplates";

interface AttachedFile {
  file: File;
  preview?: string;
  type: "image" | "document";
}

type LoadingStep = "uploading" | "outline" | "saving" | "";
type Depth = "quick" | "standard" | "deep";

const STEPS: { key: LoadingStep; label: string }[] = [
  { key: "uploading", label: "Uploading files..." },
  { key: "outline",   label: "Generating outline..." },
  { key: "saving",    label: "Saving session..." },
];

const DEPTH_OPTIONS: { key: Depth; label: string; hint: string; icon: any }[] = [
  { key: "quick",    label: "Quick",    hint: "3-4 sections · faster",    icon: Zap     },
  { key: "standard", label: "Standard", hint: "5-7 sections · balanced",  icon: BookOpen },
  { key: "deep",     label: "Deep",     hint: "7-9 sections · thorough",  icon: Flame   },
];

const SUGGESTIONS = [
  "Impact of AI on the job market",
  "Climate change in Africa",
  "How quantum computing works",
  "The future of electric vehicles",
];

interface TrendingTopic {
  topic: string;
  count: number;
}

const Research = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { canResearch, isSubscribed, usage, loading: accessLoading, refresh: refreshAccess } = useAccess();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState<Depth>("standard");
  const [selectedTemplate, setSelectedTemplate] = useState<ResearchTemplate | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingStep, setLoadingStep] = useState<LoadingStep>("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [trending, setTrending] = useState<TrendingTopic[]>([]);
  const cancelledRef = useRef(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── Fetch trending topics ──────────────────────────────────────────────────
  // Uses an aggregated SECURITY DEFINER RPC (`trending_topics`) so we get
  // cross-user trends without exposing other users' rows. Privacy-safe:
  // the RPC only returns topics that ≥2 distinct users have researched.
  useEffect(() => {
    supabase
      .rpc("trending_topics", { days_window: 7, max_topics: 6 })
      .then(({ data, error }) => {
        if (error || !data) return;
        setTrending(
          (data as { topic: string; count: number }[]).map((row) => ({
            topic: row.topic,
            count: Number(row.count) || 0,
          }))
        );
      });
  }, []);

  // ── Voice input ───────────────────────────────────────────────────────────
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Stop any in-progress recognition if the user navigates away mid-recording.
  useEffect(() => {
    return () => { recognitionRef.current?.stop(); };
  }, []);

  const toggleRecording = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      notify.error("Voice not supported", { description: "Please use Chrome or Safari to use voice input." });
      return;
    }
    if (isRecording) { recognitionRef.current?.stop(); setIsRecording(false); return; }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-US";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);
      recognition.onerror = (e: any) => { setIsRecording(false); if (e.error !== "aborted") notify.micError(e.error); };
      recognition.onresult = (e: any) => {
        const transcript = Array.from(e.results).map((r: any) => r[0].transcript).join(" ").trim();
        if (transcript) setQuery((prev) => prev ? `${prev} ${transcript}` : transcript);
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) { setIsRecording(false); notify.micError(err?.message); }
  }, [isRecording]);

  const handleFileSelect = (files: FileList | null, type: "image" | "document") => {
    if (!files) return;
    const newAttachments: AttachedFile[] = [];
    Array.from(files).forEach((file) => {
      const af: AttachedFile = { file, type };
      if (type === "image") af.preview = URL.createObjectURL(file);
      newAttachments.push(af);
    });
    setAttachments((prev) => [...prev, ...newAttachments]);
    setAttachMenuOpen(false);
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => {
      const item = prev[index];
      if (item.preview) URL.revokeObjectURL(item.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const uploadAttachments = async (): Promise<{ url: string; type: string; name?: string; text?: string; pages?: number; truncated?: boolean }[]> => {
    if (!user || attachments.length === 0) return [];
    const uploaded: { url: string; type: string; name?: string; text?: string; pages?: number; truncated?: boolean }[] = [];
    for (const att of attachments) {
      const ext = (att.file.name.split(".").pop() || "bin").toLowerCase();
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("research-attachments").upload(path, att.file);
      if (error) throw new Error(`Upload failed: ${error.message}`);
      const { data: urlData } = supabase.storage.from("research-attachments").getPublicUrl(path);
      const entry: any = {
        url: urlData.publicUrl,
        type: att.type === "image" ? att.file.type : ext,
        name: att.file.name,
      };
      // For documents, parse server-side so Claude gets the actual text.
      if (att.type === "document" && (ext === "pdf" || ext === "docx" || ext === "doc" || ext === "txt" || ext === "md")) {
        try {
          const parsed = await invokeFn<{ text: string; pages?: number; truncated: boolean; type: string }>(
            "parse-document",
            { url: entry.url, type: ext === "doc" ? "docx" : ext },
          );
          entry.text = parsed.text;
          entry.pages = parsed.pages;
          entry.truncated = parsed.truncated;
        } catch (e) {
          // Non-fatal — research still proceeds with just the URL.
          console.warn("parse-document failed for", att.file.name, e);
        }
      }
      uploaded.push(entry);
    }
    return uploaded;
  };

  const handleCancel = () => { cancelledRef.current = true; setIsSearching(false); setLoadingStep(""); };

  const handleTemplateSelect = (template: ResearchTemplate) => {
    setSelectedTemplate((prev) => prev?.id === template.id ? null : template);
    setQuery("");
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const handleSearch = async () => {
    if (!query.trim() || !user) return;
    if (!canResearch && !accessLoading) { setUpgradeOpen(true); return; }
    cancelledRef.current = false;
    setSearchError(null);
    setIsSearching(true);
    try {
      let uploadedAttachments: { url: string; type: string }[] = [];
      if (attachments.length > 0) {
        setLoadingStep("uploading");
        uploadedAttachments = await uploadAttachments();
        if (cancelledRef.current) return;
      }

      setLoadingStep("outline");
      let outlineData: any;

      if (selectedTemplate) {
        // Use template sections directly — skip AI outline generation
        outlineData = { sections: selectedTemplate.sections };
      } else {
        outlineData = await invokeFn<any>("research-outline", {
          topic: query.trim(),
          attachments: uploadedAttachments,
          provider: "claude",
          depth,
        });
      }
      if (cancelledRef.current) return;

      setLoadingStep("saving");
      const { data: session, error: dbError } = await supabase
        .from("research_sessions")
        .insert({
          user_id: user.id,
          topic: query.trim(),
          outline: { ...outlineData, attachments: uploadedAttachments, depth },
        })
        .select("id")
        .single();
      if (cancelledRef.current) return;
      if (dbError) throw dbError;

      setAttachments([]);
      setSelectedTemplate(null);
      navigate(`/outline/${session.id}`);
    } catch (err: any) {
      if (!cancelledRef.current) {
        setSearchError(err.message || "Something went wrong.");
        notify.researchFailed(err.message);
      }
    } finally {
      if (!cancelledRef.current) { setIsSearching(false); setLoadingStep(""); }
    }
  };

  const visibleSteps = STEPS.filter((s) => s.key !== "uploading" || attachments.length > 0);
  const currentStepIndex = STEPS.findIndex((s) => s.key === loadingStep);

  return (
    <AppLayout>
      <OnboardingOverlay ready={!!user} />
      <UpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} onUnlocked={refreshAccess} reason="research" />

      {/* Hidden file inputs */}
      <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFileSelect(e.target.files, "image")} />
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFileSelect(e.target.files, "image")} />
      <input ref={docInputRef} type="file" accept=".pdf,.doc,.docx,.txt" multiple className="hidden" onChange={(e) => handleFileSelect(e.target.files, "document")} />

      <div className="flex flex-col flex-1 min-h-[calc(100dvh-57px)] md:min-h-0 px-4 md:px-8 lg:px-16 pb-8 pt-6 max-w-3xl mx-auto w-full ambient-glow">

        {/* ── Greeting ── */}
        <div className="flex-1 flex flex-col items-center justify-center text-center py-6 md:py-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full">
            <h1 className="text-3xl md:text-5xl font-display font-bold text-foreground mb-3 leading-tight">
              Hi there,{" "}
              <span className="gradient-text">what should we research?</span>
            </h1>
            <p className="text-base text-muted-foreground mb-6">
              Ask anything — I'll deep dive, write a full report, and cite my sources.
            </p>

            {/* ── Trending topics ── */}
            <AnimatePresence>
              {trending.length > 0 && !query && !isSearching && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 0.1 }}
                  className="mb-5"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Flame className="w-3 h-3 text-orange-400" />
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70 font-semibold">Trending</span>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                      {trending.slice(0, 3).map(({ topic }) => (
                        <button
                          key={topic}
                          onClick={() => setQuery(topic)}
                          className="shrink-0 px-3 py-1.5 rounded-full border border-border/25 text-xs text-muted-foreground hover:text-foreground hover:border-border/50 transition-all whitespace-nowrap bg-background/30"
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Suggestion chips (when no query and no trending) ── */}
            {!query && !isSearching && trending.length === 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="flex flex-wrap justify-center gap-2 mb-6"
              >
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setQuery(s)}
                    className="px-4 py-2 rounded-full glass border border-border/30 text-sm text-muted-foreground hover:text-foreground hover:border-neon-purple/40 transition-all"
                  >
                    {s}
                  </button>
                ))}
              </motion.div>
            )}

            {/* ── Templates ── */}
            <AnimatePresence>
              {!isSearching && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="mb-4 text-left"
                >
                  <ResearchTemplates
                    onSelect={handleTemplateSelect}
                    selectedId={selectedTemplate?.id}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Selected template indicator ── */}
            <AnimatePresence>
              {selectedTemplate && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="flex items-center gap-2 mb-3 px-3 py-2 rounded-xl bg-neon-purple/10 border border-neon-purple/25 text-left"
                >
                  <selectedTemplate.icon className={`w-3.5 h-3.5 ${selectedTemplate.color} shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-semibold text-neon-purple">{selectedTemplate.name} template</span>
                    <span className="text-xs text-muted-foreground ml-1.5">— {selectedTemplate.sections.length} pre-built sections</span>
                  </div>
                  <button onClick={() => setSelectedTemplate(null)} className="text-muted-foreground hover:text-foreground">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

          </motion.div>
        </div>

        {/* ── Loading steps ── */}
        <AnimatePresence>
          {isSearching && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="mb-4 glass rounded-2xl px-5 py-4"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-foreground">Researching</span>
                <button onClick={handleCancel} className="text-xs text-muted-foreground hover:text-destructive transition-colors font-medium">Cancel</button>
              </div>
              <div className="space-y-2">
                {visibleSteps.map((step) => {
                  const idx = STEPS.indexOf(step);
                  const done   = idx < currentStepIndex;
                  const active = step.key === loadingStep;
                  return (
                    <div key={step.key} className={`flex items-center gap-3 text-sm transition-colors ${active ? "text-foreground" : done ? "text-neon-purple" : "text-muted-foreground/35"}`}>
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? "bg-neon-purple animate-pulse" : done ? "bg-neon-purple" : "bg-muted-foreground/20"}`} />
                      {step.label}
                      {active && <Loader2 className="w-3.5 h-3.5 animate-spin ml-auto text-neon-purple" />}
                      {done  && <span className="ml-auto text-xs text-neon-purple">✓</span>}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Error / retry ── */}
        <AnimatePresence>
          {searchError && !isSearching && (
            <motion.div
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="mb-4 glass rounded-2xl px-5 py-3 flex items-start gap-3 border border-destructive/20"
            >
              <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground flex-1">{searchError}</p>
              <button onClick={() => { setSearchError(null); handleSearch(); }} className="shrink-0 flex items-center gap-1 text-xs text-neon-purple font-semibold hover:underline">
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Recording indicator ── */}
        <AnimatePresence>
          {isRecording && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center justify-center gap-2 py-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-destructive animate-pulse" />
              <span className="text-sm text-destructive">Listening… tap mic to stop</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Attachment previews ── */}
        <AnimatePresence>
          {attachments.length > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="relative mb-3">
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {attachments.map((att, i) => (
                  <div key={i} className="relative shrink-0 group">
                    {att.type === "image" && att.preview
                      ? <img src={att.preview} alt="" className="w-16 h-16 rounded-xl object-cover border border-border/30" />
                      : (
                        <div className="w-16 h-16 rounded-xl bg-secondary/50 border border-border/30 flex flex-col items-center justify-center">
                          <FileText className="w-5 h-5 text-muted-foreground" />
                          <span className="text-[9px] text-muted-foreground mt-0.5 truncate max-w-[56px]">{att.file.name.split(".").pop()?.toUpperCase()}</span>
                        </div>
                      )
                    }
                    <button onClick={() => removeAttachment(i)} className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="absolute top-0 right-0 bottom-1 w-8 bg-gradient-to-l from-background/80 to-transparent pointer-events-none" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Free tier badge ── */}
        {!accessLoading && !isSubscribed && (
          <div className="flex items-center justify-center mb-3">
            <button
              onClick={() => setUpgradeOpen(true)}
              className="text-[11px] text-muted-foreground hover:text-foreground transition-colors px-3 py-1 rounded-full glass border border-border/20"
            >
              {canResearch
                ? `Free trial · ${usage.researches_used} / 1 research used`
                : "Free trial used · tap to unlock unlimited"}
            </button>
          </div>
        )}

        {/* ── Input box ── */}
        <div className="glass rounded-3xl border border-border/30 px-4 pt-3 pb-2 shadow-lg">
          <Textarea
            ref={textareaRef}
            placeholder={selectedTemplate ? `Topic for your ${selectedTemplate.name} (e.g. ${selectedTemplate.topicPlaceholder})` : "Ask me to research anything..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSearch(); } }}
            rows={2}
            className="bg-transparent border-none text-foreground text-base placeholder:text-muted-foreground/50 resize-none min-h-[60px] max-h-[200px] focus-visible:ring-0 focus-visible:ring-offset-0 px-1 py-1 mb-1"
            disabled={isSearching}
          />

          {/* Depth toggle row */}
          <div className="flex items-center justify-center mb-1.5">
            <div className="flex items-center gap-0.5 bg-background/40 border border-border/30 rounded-full px-1 py-0.5">
              {DEPTH_OPTIONS.map(({ key, label, hint, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setDepth(key)}
                  disabled={isSearching}
                  title={hint}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
                    depth === key
                      ? key === "deep"
                        ? "bg-neon-purple text-white"
                        : key === "quick"
                        ? "bg-neon-cyan/80 text-white"
                        : "bg-foreground/10 text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Controls row */}
          <div className="flex items-center justify-between">
            {/* Left: attach */}
            <Popover open={attachMenuOpen} onOpenChange={setAttachMenuOpen}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" disabled={isSearching} aria-label="Attach"
                  className="shrink-0 rounded-full w-9 h-9 text-muted-foreground hover:text-neon-purple disabled:text-muted-foreground/40">
                  <Plus className="w-5 h-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-48 p-2">
                <button onClick={() => imageInputRef.current?.click()} className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-accent/50 transition-colors">
                  <Image className="w-4 h-4 text-neon-purple" /> Photo Library
                </button>
                <button onClick={() => cameraInputRef.current?.click()} className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-accent/50 transition-colors">
                  <Camera className="w-4 h-4 text-neon-blue" /> Camera
                </button>
                <button onClick={() => docInputRef.current?.click()} className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-accent/50 transition-colors">
                  <FileText className="w-4 h-4 text-neon-cyan" /> Document
                </button>
              </PopoverContent>
            </Popover>

            {/* Right: mic + send */}
            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="icon" onClick={toggleRecording} disabled={isSearching} aria-label="Voice input"
                className={`shrink-0 rounded-full w-9 h-9 ${isRecording ? "text-destructive bg-destructive/10 animate-pulse" : "text-muted-foreground hover:text-neon-purple disabled:text-muted-foreground/40"}`}>
                {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </Button>
              <Button size="icon" onClick={handleSearch} disabled={!query.trim() || isSearching} aria-label="Send"
                className="shrink-0 rounded-full w-10 h-10 gradient-primary text-primary-foreground glow-purple disabled:opacity-50">
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default Research;
