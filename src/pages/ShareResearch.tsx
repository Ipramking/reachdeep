import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Loader2, ExternalLink, Clock } from "lucide-react";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";

interface ResearchData {
  executive_summary: string;
  findings: { title: string; content: string }[];
  sources: { title: string; type: string; url: string }[];
}

const sourceColors: Record<string, string> = {
  article: "bg-neon-blue/10 text-neon-blue border-neon-blue/20",
  paper: "bg-neon-purple/10 text-neon-purple border-neon-purple/20",
  social: "bg-neon-cyan/10 text-neon-cyan border-neon-cyan/20",
  podcast: "bg-accent/10 text-accent border-accent/20",
  report: "bg-neon-blue/10 text-neon-blue border-neon-blue/20",
  book: "bg-neon-purple/10 text-neon-purple border-neon-purple/20",
};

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
              if (!src) return <sup key={n}>[{n}]</sup>;
              return (
                <a key={n} href={`#source-${n}`} title={src.title}
                  onClick={(e) => { e.preventDefault(); document.getElementById(`source-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
                  className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded text-[10px] font-semibold bg-neon-purple/15 text-neon-purple hover:bg-neon-purple/25 transition-colors no-underline align-baseline mx-0.5">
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

const MD = ({ content, sources }: { content: string; sources: ResearchData["sources"] }) => (
  <ReactMarkdown
    components={{
      p: ({ children }) => (
        <p>{Array.isArray(children) ? children.map((c, i) => typeof c === "string" ? <InlineCitations key={i} text={c} sources={sources} /> : c) : typeof children === "string" ? <InlineCitations text={children} sources={sources} /> : children}</p>
      ),
      li: ({ children }) => (
        <li>{Array.isArray(children) ? children.map((c, i) => typeof c === "string" ? <InlineCitations key={i} text={c} sources={sources} /> : c) : typeof children === "string" ? <InlineCitations text={children} sources={sources} /> : children}</li>
      ),
    }}
  >
    {content}
  </ReactMarkdown>
);

const ShareResearch = () => {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState("");
  const [research, setResearch] = useState<ResearchData | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("research_sessions")
      .select("topic, results, is_public")
      .eq("id", id)
      .single()
      .then(({ data, error }) => {
        const raw = data?.results as any;
        if (error || !data || !data.is_public || !raw) {
          setNotFound(true);
        } else {
          setTopic(data.topic);
          // Older/truncated sessions may be missing fields (e.g. the AI
          // response got cut off before `sources` was generated) — default
          // them so the page renders instead of crashing.
          setResearch({
            executive_summary: raw.executive_summary || "",
            findings: Array.isArray(raw.findings) ? raw.findings : [],
            sources: Array.isArray(raw.sources) ? raw.sources : [],
          });
        }
        setLoading(false);
      });
  }, [id]);

  const readingTime = research
    ? Math.max(1, Math.ceil([research.executive_summary, ...research.findings.map((f) => f.content)].join(" ").split(/\s+/).length / 200))
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-neon-purple" />
      </div>
    );
  }

  if (notFound || !research) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Not available</h1>
          <p className="text-sm text-muted-foreground mb-6">This research isn't shared publicly, or the link is invalid.</p>
          <Link to="/"><Button className="gradient-primary text-primary-foreground glow-purple">Go to DeepDive</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border/30 bg-background/90 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <DeepDiveLogoIcon size={16} />
            <span className="text-base font-display font-bold gradient-text">DeepDive</span>
          </Link>
          <Link to="/signup">
            <Button size="sm" variant="ghost" className="text-xs">Make your own →</Button>
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 md:px-8 py-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground mb-2">{topic}</h1>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-6">
            <Clock className="w-3 h-3" />
            <span>{readingTime} min read</span>
            <span>·</span>
            <span>{research.findings.length} sections</span>
            <span>·</span>
            <span>{research.sources.length} sources</span>
            <span>·</span>
            <span className="text-neon-purple">Public share</span>
          </div>
        </motion.div>

        <div className="glass rounded-2xl p-4 mb-3">
          <h2 className="text-sm font-display font-semibold text-foreground uppercase tracking-wide mb-3">Summary</h2>
          <div className="prose prose-invert prose-sm max-w-none text-foreground/80 leading-relaxed">
            <MD content={research.executive_summary.replace(/\s*\[\d+\](\[\d+\])*/g, "")} sources={research.sources} />
          </div>
        </div>

        {research.findings.map((f, i) => (
          <div key={i} className="glass rounded-2xl p-4 mb-3">
            <h2 className="text-sm font-display font-semibold text-foreground mb-3">{f.title}</h2>
            <div className="prose prose-invert prose-sm max-w-none text-foreground/80 leading-relaxed">
              <MD content={f.content.replace(/\s*\[\d+\](\[\d+\])*/g, "")} sources={research.sources} />
            </div>
          </div>
        ))}

        <div className="glass rounded-2xl p-4">
          <h2 className="text-sm font-display font-semibold text-foreground uppercase tracking-wide mb-3">Sources</h2>
          <div className="space-y-2">
            {research.sources.map((s, idx) => (
              <a key={idx} id={`source-${idx + 1}`} href={s.url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-background/30 hover:bg-background/50 transition-colors group scroll-mt-20">
                <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] rounded-md text-[10px] font-bold bg-neon-purple/15 text-neon-purple shrink-0">{idx + 1}</span>
                <Badge variant="outline" className={`text-[10px] shrink-0 ${sourceColors[s.type] || ""}`}>{s.type}</Badge>
                <span className="text-xs text-foreground/80 group-hover:text-foreground flex-1 line-clamp-2 leading-snug">{s.title}</span>
                <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
              </a>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground/70 mt-8">
          Generated with <Link to="/" className="text-neon-purple hover:underline">DeepDive</Link>
        </p>
      </div>
    </div>
  );
};

export default ShareResearch;
