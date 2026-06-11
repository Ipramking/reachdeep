import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Send, Loader2, MessageCircle, BookOpen, PenLine, Plus, Mic, Lock } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { invokeFn } from "@/lib/invokeFn";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notify";
import ReactMarkdown from "react-markdown";
import AppLayout from "@/components/AppLayout";
import ClaudeLinkButton from "@/components/ClaudeLinkButton";
import { useAccess } from "@/hooks/useAccess";
import UpgradeModal from "@/components/UpgradeModal";
import { PageLoader } from "@/components/SkeletonCard";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: "conversation" | "research";
  researchData?: any;
}

const MODE_META = {
  conversation: {
    label: "Chat",
    subtitle: "Ask questions about your research",
    icon: MessageCircle,
  },
  research: {
    label: "Research",
    subtitle: "Request a deeper dive on any topic",
    icon: BookOpen,
  },
} as const;

const ResearchChat = () => {
  const navigate = useNavigate();
  const { sessionId } = useParams();
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"conversation" | "research">("conversation");
  const [loading, setLoading] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<"chat_followup" | "research_followup">("chat_followup");
  const { canChat, canResearchFollowup, trackUsage, refresh: refreshAccess } = useAccess();
  const [topic, setTopic] = useState("");
  const [sessionContext, setSessionContext] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId || !user) return;

    supabase
      .from("research_sessions")
      .select("topic, outline, results")
      .eq("id", sessionId)
      .single()
      .then(({ data }) => {
        if (data) {
          setTopic(data.topic);
          const results = data.results as any;
          setSessionContext({
            topic: data.topic,
            outline: data.outline,
            summary: results?.executive_summary || "",
          });
        }
      });

    supabase
      .from("research_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) {
          setMessages(
            data.map((m: any) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              mode: m.mode,
            }))
          );
        }
        setSessionLoading(false);
      });
  }, [sessionId, user]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || !user || !sessionId) return;

    // Gate each mode's FIRST message independently
    const isFirstChatMsg = !messages.some((m) => m.mode === "conversation" && m.role === "user");
    const isFirstResearchMsg = !messages.some((m) => m.mode === "research" && m.role === "user");

    if (mode === "conversation" && isFirstChatMsg && !canChat) {
      setUpgradeReason("chat_followup");
      setUpgradeOpen(true);
      return;
    }
    if (mode === "research" && isFirstResearchMsg && !canResearchFollowup) {
      setUpgradeReason("research_followup");
      setUpgradeOpen(true);
      return;
    }

    const userMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: input.trim(),
      mode,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      await supabase.from("research_messages").insert({
        session_id: sessionId,
        user_id: user.id,
        role: "user",
        content: userMsg.content,
        mode,
      });

      const data = await invokeFn<any>("research-chat", {
        message: userMsg.content,
        mode,
        context: sessionContext,
        history: messages.slice(-5).map((m) => ({ role: m.role, content: m.content })),
        provider: "claude",
      });

      let assistantContent = "";
      let researchData: any;

      if (data.type === "research" && Array.isArray(data.data?.findings)) {
        assistantContent = data.data.findings
          .map((f: any) => `### ${f.title}\n${f.content}`)
          .join("\n\n");
        researchData = data.data;
      } else if (data.type === "research") {
        // AI response was truncated/malformed before findings could be parsed.
        assistantContent = "Sorry, I couldn't generate that research section properly. Please try again.";
      } else {
        assistantContent = data.content;
      }

      const assistantMsg: ChatMessage = {
        id: `temp-${Date.now()}-a`,
        role: "assistant",
        content: assistantContent,
        mode,
        researchData,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      await supabase.from("research_messages").insert({
        session_id: sessionId,
        user_id: user.id,
        role: "assistant",
        content: assistantContent,
        mode,
      });

      // Track usage on first message of each mode
      if (mode === "conversation" && isFirstChatMsg) {
        await trackUsage("chat");
      }
      if (mode === "research" && isFirstResearchMsg) {
        await trackUsage("research_followup");
      }
    } catch (err: any) {
      notify.chatFailed(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getClaudeContent = () => {
    const researchSection = sessionContext
      ? `# ${sessionContext.topic}\n\n## Research Summary\n${sessionContext.summary || "(no summary available)"}\n\n`
      : "";
    const convoSection =
      messages.length > 0
        ? `## Conversation History\n\n${messages
            .map((m) => `**${m.role === "user" ? "You" : "Assistant"}:** ${m.content}`)
            .join("\n\n")}`
        : "";
    return `${researchSection}${convoSection}`.trim();
  };

  const mobileHeader = (
    <div className="flex items-center gap-2 flex-1 min-w-0">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate(-1)}
        className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px] shrink-0 -ml-2"
      >
        <ArrowLeft className="w-5 h-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-display font-bold text-foreground truncate">{topic}</p>
        <p className="text-[10px] text-muted-foreground">Follow-up</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate("/research")}
        className="shrink-0 rounded-full w-9 h-9 text-muted-foreground hover:text-neon-purple"
        title="New Research"
      >
        <PenLine className="w-4 h-4" />
      </Button>
      <ClaudeLinkButton contentLabel="research & conversation" getContent={getClaudeContent} />
    </div>
  );

  if (sessionLoading) {
    return <AppLayout><PageLoader /></AppLayout>;
  }

  return (
    <AppLayout mobileHeader={mobileHeader}>
      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        onUnlocked={refreshAccess}
        reason={upgradeReason}
      />
      <div className="flex flex-col max-w-3xl mx-auto w-full flex-1 min-h-0" style={{ height: "calc(100dvh - 57px)" }}>

        {/* Desktop header */}
        <div className="hidden md:flex items-center gap-3 px-8 pt-6 pb-3 border-b border-border/30 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px] shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-display font-bold text-foreground truncate">{topic}</h1>
            <p className="text-xs text-muted-foreground">Follow-up chat</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/research")}
            className="shrink-0 rounded-full w-9 h-9 text-muted-foreground hover:text-neon-purple"
            title="New Research"
          >
            <PenLine className="w-4 h-4" />
          </Button>
          <ClaudeLinkButton contentLabel="research & conversation" getContent={getClaudeContent} />
        </div>

        {/* Mode toggle */}
        <div className="px-4 md:px-8 pt-3 pb-2 shrink-0 border-b border-border/30 md:border-none">
          <div
            role="radiogroup"
            aria-label="Response mode"
            className="flex gap-1 p-1 rounded-xl bg-secondary/50"
          >
            {(["conversation", "research"] as const).map((m) => {
              const meta = MODE_META[m];
              const Icon = meta.icon;
              const isActive = mode === m;
              const isFirstOfMode = !messages.some((msg) => msg.mode === m && msg.role === "user");
              const isLocked = m === "conversation"
                ? isFirstOfMode && !canChat
                : isFirstOfMode && !canResearchFollowup;
              return (
                <button
                  key={m}
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => setMode(m)}
                  title={meta.subtitle}
                  className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground/70"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {isLocked ? <Lock className="w-3.5 h-3.5 text-muted-foreground/50" /> : <Icon className="w-3.5 h-3.5" />}
                    {meta.label}
                    {isLocked && <span className="text-[9px] text-muted-foreground/50">(locked)</span>}
                  </span>
                  <span className={`text-[9px] font-normal leading-tight ${isActive ? "text-muted-foreground" : "text-muted-foreground/50"}`}>
                    {meta.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-4 space-y-3">
          {messages.length === 0 && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-1">
                  {MODE_META[mode].subtitle}
                </p>
                <p className="text-[10px] text-muted-foreground/60">AI remembers your research context</p>
              </div>
            </div>
          )}

          <AnimatePresence>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                    msg.role === "user" ? "gradient-primary text-primary-foreground" : "glass"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <div className="prose prose-invert prose-sm max-w-none text-foreground/90 text-sm leading-relaxed">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-sm">{msg.content}</p>
                  )}
                  {msg.mode === "research" && msg.role === "assistant" && (
                    <div className="mt-1.5 flex items-center gap-1 text-[10px] text-neon-purple/60">
                      <BookOpen className="w-3 h-3" /> Research mode
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
              <div className="glass rounded-2xl px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-neon-purple/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-2 h-2 rounded-full bg-neon-purple/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-2 h-2 rounded-full bg-neon-purple/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </motion.div>
          )}

          <div ref={scrollRef} />
        </div>

        {/* Input — Gemini-style stacked composer */}
        <div className="px-3 md:px-8 pb-3 md:pb-4 pt-2 shrink-0 safe-bottom">
          <div className="glass rounded-3xl border border-border/30 px-3 pt-2.5 pb-2 shadow-lg">
            <Textarea
              placeholder={mode === "conversation" ? "Ask a question…" : "Request research on…"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              rows={1}
              className="bg-transparent border-none text-foreground text-base md:text-sm placeholder:text-muted-foreground/50 resize-none min-h-[44px] max-h-[160px] focus-visible:ring-0 focus-visible:ring-offset-0 px-1 py-1.5 mb-1"
              disabled={loading}
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Attach (coming soon)"
                  disabled
                  className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-accent/40 transition-colors disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Voice (coming soon)"
                  disabled
                  className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-accent/40 transition-colors disabled:opacity-50"
                >
                  <Mic className="w-4 h-4" />
                </button>
                <Button
                  size="icon"
                  onClick={sendMessage}
                  disabled={!input.trim() || loading}
                  aria-label="Send"
                  className="shrink-0 rounded-full w-9 h-9 gradient-primary text-primary-foreground glow-purple disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default ResearchChat;
