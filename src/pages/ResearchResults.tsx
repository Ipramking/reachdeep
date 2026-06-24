import { useState, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Copy, ArrowLeft, Check, ExternalLink, Loader2, Clock, MessageSquare, Share2, FileText, FileDown, Telescope, FileType } from "lucide-react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { generatePDF } from "@/lib/generatePDF";
import { generateDocx } from "@/lib/generateDocx";
import { notify } from "@/lib/notify";
import ReactMarkdown from "react-markdown";
import AppLayout from "@/components/AppLayout";
import ClaudeLinkButton from "@/components/ClaudeLinkButton";
import { useAccess } from "@/hooks/useAccess";
import UpgradeModal from "@/components/UpgradeModal";
import { PageLoader } from "@/components/SkeletonCard";

interface ResearchImage {
  url: string;
  caption: string;
}

interface ResearchData {
  executive_summary: string;
  findings: { title: string; content: string; images?: ResearchImage[] }[];
  sources: { title: string; type: string; url: string }[];
  images?: ResearchImage[];
}

const sourceColors: Record<string, string> = {
  article: "bg-neon-blue/10 text-neon-blue border-neon-blue/20",
  paper: "bg-neon-purple/10 text-neon-purple border-neon-purple/20",
  social: "bg-neon-cyan/10 text-neon-cyan border-neon-cyan/20",
  podcast: "bg-accent/10 text-accent border-accent/20",
  report: "bg-neon-blue/10 text-neon-blue border-neon-blue/20",
  book: "bg-neon-purple/10 text-neon-purple border-neon-purple/20",
};

const sectionVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.1 * i, duration: 0.4, ease: [0.25, 0.1, 0.25, 1] as const },
  }),
};

/**
 * Renders text containing inline citations like "claim [1][3]" and turns
 * the [n] tokens into clickable badges that scroll to the source.
 */
const InlineCitations = ({ text, sources }: { text: string; sources: ResearchData["sources"] }) => {
  const parts = text.split(/(\[\d+(?:\]\[\d+)*\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const match = part.match(/^\[(\d+(?:\]\[\d+)*)\]$/);
        if (!match) return <span key={i}>{part}</span>;
        const nums = match[1].split("][").map((n) => parseInt(n, 10));
        return (
          <span key={i} className="inline-flex gap-0.5 align-baseline">
            {nums.map((n) => {
              const src = sources[n - 1];
              if (!src) return <sup key={n} className="text-muted-foreground">[{n}]</sup>;
              return (
                <a
                  key={n}
                  href={`#source-${n}`}
                  title={src.title}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`source-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded text-[10px] font-semibold bg-neon-purple/15 text-neon-purple hover:bg-neon-purple/25 transition-colors no-underline align-baseline mx-0.5"
                >
                  {n}
                </a>
              );
            })}
          </span>
        );
      })}
    </>
  );
};

/**
 * Wrap ReactMarkdown so that inline-citation tokens like [1][3] inside
 * paragraph text get rendered as clickable badges. We post-process by
 * splitting on the citation regex inside any text node we render.
 */
const MarkdownWithCitations = ({ content, sources }: { content: string; sources: ResearchData["sources"] }) => (
  <ReactMarkdown
    components={{
      p: ({ children }) => (
        <p>
          {Array.isArray(children)
            ? children.map((c, i) => (typeof c === "string" ? <InlineCitations key={i} text={c} sources={sources} /> : c))
            : typeof children === "string"
            ? <InlineCitations text={children} sources={sources} />
            : children}
        </p>
      ),
      li: ({ children }) => (
        <li>
          {Array.isArray(children)
            ? children.map((c, i) => (typeof c === "string" ? <InlineCitations key={i} text={c} sources={sources} /> : c))
            : typeof children === "string"
            ? <InlineCitations text={children} sources={sources} />
            : children}
        </li>
      ),
    }}
  >
    {content}
  </ReactMarkdown>
);

const ImageGallery = ({ images }: { images: ResearchImage[] }) => (
  <div className="mt-3 space-y-3">
    {images.map((img, i) => (
      <div key={i} className="rounded-xl overflow-hidden border border-border/20">
        <img src={img.url} alt={img.caption} className="w-full h-auto" loading="lazy" />
        {img.caption && (
          <p className="text-[11px] text-muted-foreground px-3 py-2 bg-secondary/30 italic">{img.caption}</p>
        )}
      </div>
    ))}
  </div>
);

/** Strip inline [N] citation markers from text before display. */
function stripCitations(text: string): string {
  return text.replace(/\s*\[\d+\](\[\d+\])*/g, "");
}

const ResearchResults = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState("");
  const [research, setResearch] = useState<ResearchData | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<"download" | "share" | "chat">("download");
  const { canDownload, canShare, canChat, canResearchFollowup, canResearch, trackUsage, refresh: refreshAccess, isSubscribed, planType, subscriptionEnd } = useAccess();
  const { user } = useAuth();

  useEffect(() => {
    if (!id) return;
    supabase
      .from("research_sessions")
      .select("topic, results")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        if (data) {
          setTopic(data.topic);
          const raw = data.results as any;
          if (raw) {
            // Older/truncated sessions may be missing fields (e.g. the AI
            // response got cut off before `sources` was generated) — default
            // them so the page renders instead of crashing.
            setResearch({
              executive_summary: raw.executive_summary || "",
              findings: Array.isArray(raw.findings) ? raw.findings : [],
              sources: Array.isArray(raw.sources) ? raw.sources : [],
              images: Array.isArray(raw.images) ? raw.images : undefined,
            });
          }
        }
        setLoading(false);
      });
  }, [id]);

  const readingTime = useMemo(() => {
    if (!research) return 0;
    const text = [research.executive_summary, ...research.findings.map((f) => f.content)].join(" ");
    return Math.max(1, Math.ceil(text.split(/\s+/).length / 200));
  }, [research]);

  const buildMarkdown = useCallback(() => {
    if (!research) return "";
    return `# ${topic}\n\n## Executive Summary\n${research.executive_summary}\n\n${research.findings
      .map((f, i) => `## ${i + 1}. ${f.title}\n${f.content}`)
      .join("\n\n")}\n\n## Sources\n${research.sources
      .map((s, i) => `${i + 1}. [${s.type}] ${s.title} — ${s.url}`)
      .join("\n")}`;
  }, [research, topic]);

  const handleCopy = useCallback(() => {
    if (!research) return;
    navigator.clipboard.writeText(buildMarkdown());
    setCopied(true);
    notify.copied("Research copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  }, [research, buildMarkdown]);

  const getContent = useCallback(() => buildMarkdown(), [buildMarkdown]);

  // Notify user if their plan has expired (shown once on mount)
  useEffect(() => {
    if (!isSubscribed && planType && subscriptionEnd) {
      // They have a subscription record but it's no longer active → expired
      notify.planExpired(planType, subscriptionEnd);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExportMarkdown = useCallback(async () => {
    if (!research) return;
    if (!canDownload) { setUpgradeReason("download"); setUpgradeOpen(true); return; }
    const blob = new Blob([buildMarkdown()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${topic.slice(0, 60).replace(/[^\w\s-]/g, "").trim() || "research"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    await trackUsage("download");
  }, [research, topic, buildMarkdown, canDownload, trackUsage]);

  const handleDeepDive = useCallback(async (sectionTitle: string, sectionContent: string) => {
    if (!user) return;
    if (!canResearch) { setUpgradeReason("research" as any); setUpgradeOpen(true); return; }
    const deepTopic = `${sectionTitle} — Deep Dive (from: ${topic})`;
    // Build a focused outline from the section content
    const focusedSections = [
      { title: "Overview & Key Concepts", description: `Define and explain the core concepts around: ${sectionTitle}` },
      { title: "In-Depth Analysis", description: `Detailed analysis expanding on: ${sectionContent.slice(0, 200)}` },
      { title: "Evidence & Data", description: "Supporting data, statistics, research findings, and expert perspectives." },
      { title: "Real-World Examples", description: "Concrete case studies and examples that illustrate this topic in practice." },
      { title: "Implications & Impact", description: "What this means in context — consequences, opportunities, and broader significance." },
      { title: "Open Questions & Future Outlook", description: "Unresolved aspects, ongoing debates, and where this is heading." },
    ];
    try {
      const { data: session, error } = await supabase
        .from("research_sessions")
        .insert({
          user_id: user.id,
          topic: deepTopic,
          outline: { sections: focusedSections, depth: "deep" },
        })
        .select("id")
        .single();
      if (error) throw error;
      navigate(`/outline/${session.id}`);
    } catch (e: any) {
      notify.error("Couldn't start deep dive", { description: e.message });
    }
  }, [user, topic, canResearch, navigate]);

  const handleShare = useCallback(async () => {
    if (!id) return;
    if (!canShare) { setUpgradeReason("share"); setUpgradeOpen(true); return; }
    const shareUrl = `${window.location.origin}/share/${id}`;
    try {
      // Mark as public so the share page can read it without auth
      await supabase.from("research_sessions").update({ is_public: true }).eq("id", id);
    } catch {
      /* if column doesn't exist yet, link still works for owner */
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify.shared(shareUrl);
    } catch {
      notify.info("Share link", { description: shareUrl });
    }
    await trackUsage("share");
  }, [id, canShare, trackUsage]);

  if (loading) {
    return <AppLayout><PageLoader /></AppLayout>;
  }

  if (!research) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-full min-h-[60vh]">
          <div className="text-center">
            <p className="text-muted-foreground mb-4">Research not found</p>
            <Button onClick={() => navigate("/research")} className="gradient-primary text-primary-foreground">
              New Research
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const actionButtons = (
    <div className="flex gap-1 shrink-0">
      <Button variant="ghost" size="icon" onClick={handleCopy} aria-label="Copy markdown" className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px]">
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </Button>
      <Button variant="ghost" size="icon" onClick={handleShare} aria-label="Share" className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px]">
        <Share2 className="w-4 h-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Download" className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px]">
            <Download className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={async () => {
            if (!canDownload) { setUpgradeReason("download"); setUpgradeOpen(true); return; }
            generatePDF(topic, research);
            await trackUsage("download");
          }}>
            <FileDown className="w-4 h-4 mr-2 text-neon-purple" /> Download PDF
          </DropdownMenuItem>
          <DropdownMenuItem onClick={async () => {
            if (!canDownload) { setUpgradeReason("download"); setUpgradeOpen(true); return; }
            try {
              await generateDocx(topic, research);
              await trackUsage("download");
            } catch (e: any) {
              notify.error("DOCX export failed", { description: e.message });
            }
          }}>
            <FileType className="w-4 h-4 mr-2 text-sky-400" /> Download Word (.docx)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleExportMarkdown}>
            <FileText className="w-4 h-4 mr-2 text-neon-blue" /> Download Markdown
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ClaudeLinkButton contentLabel="research" getContent={getContent} />
    </div>
  );

  const mobileHeader = (
    <div className="flex items-center gap-2 flex-1 min-w-0">
      <button onClick={() => navigate(-1)} aria-label="Go back" className="min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground rounded-xl hover:bg-accent/30 transition-colors shrink-0 -ml-2">
        <ArrowLeft className="w-5 h-5" />
      </button>
      <p className="text-sm font-display font-bold text-foreground truncate flex-1">{topic}</p>
      {actionButtons}
    </div>
  );

  return (
    <AppLayout mobileHeader={mobileHeader}>
      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        onUnlocked={refreshAccess}
        reason={upgradeReason}
      />
      <div className="px-4 md:px-8 pt-2 md:pt-6 pb-6 max-w-3xl mx-auto w-full ambient-glow">

        {/* Desktop header */}
        <div className="hidden md:flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="text-muted-foreground rounded-xl min-w-[44px] min-h-[44px] shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-display font-bold text-foreground truncate">{topic}</h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{readingTime} min read</span>
              <span>·</span>
              <span>{research.findings.length} sections</span>
              <span>·</span>
              <span>{research.sources.length} sources</span>
            </div>
          </div>
          {actionButtons}
        </div>

        {/* Mobile topic header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="md:hidden mb-5">
          <h1 className="text-xl font-display font-bold text-foreground mb-1.5">{topic}</h1>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{readingTime} min</span>
            <span>·</span>
            <span>{research.findings.length} sections</span>
            <span>·</span>
            <span>{research.sources.length} sources</span>
          </div>
        </motion.div>

        {/* Top-level images */}
        {research.images && research.images.length > 0 && (
          <motion.div custom={0} initial="hidden" animate="visible" variants={sectionVariants} className="mb-3">
            <ImageGallery images={research.images} />
          </motion.div>
        )}

        {/* Executive Summary */}
        <motion.div custom={0} initial="hidden" animate="visible" variants={sectionVariants} className="glass rounded-2xl p-4 mb-3">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-0.5 h-5 gradient-primary rounded-full" />
            <h2 className="text-sm font-display font-semibold text-foreground uppercase tracking-wide">Summary</h2>
          </div>
          <div className="prose prose-invert prose-sm max-w-none text-foreground/80 leading-relaxed">
            <MarkdownWithCitations content={stripCitations(research.executive_summary)} sources={research.sources} />
          </div>
        </motion.div>

        {/* Findings — empty state for sessions saved before the fix */}
        {research.findings.length === 0 && (
          <motion.div custom={1} initial="hidden" animate="visible" variants={sectionVariants} className="glass rounded-2xl p-5 mb-3 text-center">
            <p className="text-sm text-muted-foreground mb-3">
              The detailed sections for this research couldn't be recovered.
            </p>
            <Button
              onClick={() => navigate("/research")}
              className="gradient-primary text-primary-foreground text-xs h-8 px-4 rounded-xl"
            >
              Generate new research
            </Button>
          </motion.div>
        )}

        {/* Findings */}
        {research.findings.map((finding, i) => (
          <motion.div key={i} custom={i + 1} initial="hidden" animate="visible" variants={sectionVariants} className="glass rounded-2xl p-4 mb-3">
            <div className="flex items-start gap-2 mb-3">
              <div className="w-0.5 h-5 gradient-primary rounded-full shrink-0 mt-0.5" />
              <h2 className="text-sm font-display font-semibold text-foreground flex-1 leading-snug">{finding.title}</h2>
            </div>
            <div className="mb-3">
              <button
                onClick={() => handleDeepDive(finding.title, finding.content)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neon-purple/10 border border-neon-purple/25 text-neon-purple text-xs font-semibold hover:bg-neon-purple/20 hover:border-neon-purple/40 transition-all active:scale-95"
              >
                <Telescope className="w-3.5 h-3.5 shrink-0" />
                Deep dive this section
              </button>
            </div>
            <div className="prose prose-invert prose-sm max-w-none text-foreground/80 leading-relaxed">
              <MarkdownWithCitations content={stripCitations(finding.content)} sources={research.sources} />
            </div>
            {finding.images && finding.images.length > 0 && <ImageGallery images={finding.images} />}
          </motion.div>
        ))}

        {/* Sources */}
        <motion.div custom={research.findings.length + 1} initial="hidden" animate="visible" variants={sectionVariants} className="glass rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-0.5 h-5 gradient-primary rounded-full" />
            <h2 className="text-sm font-display font-semibold text-foreground uppercase tracking-wide">Sources</h2>
            <Badge variant="secondary" className="text-[10px] bg-secondary text-secondary-foreground ml-auto">
              {research.sources.length}
            </Badge>
          </div>
          <div className="space-y-2">
            {research.sources.map((source, idx) => (
              <a
                key={`${idx}-${source.title}`}
                id={`source-${idx + 1}`}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-background/30 hover:bg-background/50 transition-colors group scroll-mt-20"
              >
                <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] rounded-md text-[10px] font-bold bg-neon-purple/15 text-neon-purple shrink-0">
                  {idx + 1}
                </span>
                <Badge variant="outline" className={`text-[10px] shrink-0 ${sourceColors[source.type] || ""}`}>
                  {source.type}
                </Badge>
                <span className="text-xs text-foreground/80 group-hover:text-foreground transition-colors flex-1 line-clamp-2 leading-snug">{source.title}</span>
                <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
              </a>
            ))}
          </div>
        </motion.div>

        {/* Follow Up Button */}
        <motion.div custom={research.findings.length + 2} initial="hidden" animate="visible" variants={sectionVariants} className="mt-4">
          <Button
            onClick={() => {
              // At least one follow-up mode must be available
              if (!canChat && !canResearchFollowup) {
                setUpgradeReason("chat");
                setUpgradeOpen(true);
                return;
              }
              navigate(`/chat/${id}`);
            }}
            className="w-full gradient-primary text-primary-foreground glow-purple h-12 text-sm font-display font-semibold rounded-2xl"
          >
            <MessageSquare className="w-4 h-4 mr-2" /> Follow Up
          </Button>
          {(!canChat || !canResearchFollowup) && (
            <p className="text-center text-[11px] text-muted-foreground mt-2">
              {canChat && !canResearchFollowup
                ? "Chat mode available · Research mode limit reached"
                : !canChat && canResearchFollowup
                ? "Research mode available · Chat mode limit reached"
                : "Free follow-up limit reached · unlock to continue"}
            </p>
          )}
        </motion.div>
      </div>
    </AppLayout>
  );
};

export default ResearchResults;
