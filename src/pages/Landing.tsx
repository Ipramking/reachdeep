import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Search, FileText, MessageCircle,
  BookOpen, ArrowRight, Zap, Globe, Shield, Check, Lock,
  LayoutTemplate, Gauge, Telescope, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";
import { useAuth } from "@/contexts/AuthContext";

const features = [
  {
    icon: Search,
    title: "Deep Research",
    desc: "Ask anything. Claude dives deep across live web sources and synthesises a comprehensive, structured report in seconds.",
    color: "text-neon-purple",
    glow: "bg-neon-purple/10",
    badge: null,
  },
  {
    icon: FileText,
    title: "Editable Outlines",
    desc: "Before generating the full paper, review and reshape the outline. Add sections, reorder, or instruct the AI to adjust the angle.",
    color: "text-neon-blue",
    glow: "bg-neon-blue/10",
    badge: null,
  },
  {
    icon: BookOpen,
    title: "Cited Sources",
    desc: "Every finding links back to its source — articles, papers, podcasts, reports — so you can verify or read further.",
    color: "text-neon-cyan",
    glow: "bg-neon-cyan/10",
    badge: null,
  },
  {
    icon: LayoutTemplate,
    title: "Research Templates",
    desc: "Start with a professional pre-built structure — Market Research, Lab Report, News Briefing, Business Plan, and more.",
    color: "text-neon-purple",
    glow: "bg-neon-purple/10",
    badge: "New",
  },
  {
    icon: Gauge,
    title: "Research Depth",
    desc: "Choose Quick (3–4 sections), Standard (5–7), or Deep (7–9). Match the depth to your deadline.",
    color: "text-neon-blue",
    glow: "bg-neon-blue/10",
    badge: "New",
  },
  {
    icon: Telescope,
    title: "Section Deep Dive",
    desc: "Spot something interesting in a report? Hit 'Deep dive' on any section to spin up a full focused research report on it.",
    color: "text-neon-cyan",
    glow: "bg-neon-cyan/10",
    badge: "New",
  },
  {
    icon: TrendingUp,
    title: "Trending Topics",
    desc: "See what other users are researching this week — one tap to start your own report on any trending topic.",
    color: "text-orange-400",
    glow: "bg-orange-400/10",
    badge: "New",
  },
  {
    icon: MessageCircle,
    title: "Follow-up Chat",
    desc: "Done reading? Ask follow-up questions in Chat mode or trigger a deeper research drill-down — all in context.",
    color: "text-neon-purple",
    glow: "bg-neon-purple/10",
    badge: null,
  },
  {
    icon: Zap,
    title: "Voice Input",
    desc: "Speak your research query hands-free with real-time voice transcription.",
    color: "text-neon-blue",
    glow: "bg-neon-blue/10",
    badge: null,
  },
  {
    icon: Globe,
    title: "Attach & Analyse",
    desc: "Upload images or documents alongside your query. The AI reads and analyses them as part of your research.",
    color: "text-neon-cyan",
    glow: "bg-neon-cyan/10",
    badge: null,
  },
];

const steps = [
  { n: "01", title: "Ask a question", desc: "Type or speak any research topic — broad or specific." },
  { n: "02", title: "Review the outline", desc: "Edit the AI-generated structure before the full report is written." },
  { n: "03", title: "Read your report", desc: "Get a full research document with findings, analysis, and citations." },
  { n: "04", title: "Go deeper", desc: "Follow up in chat, deep-dive any section into its own full report, or export to PDF." },
];

export default function Landing() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  // Already logged in → skip landing page, go straight to the app
  useEffect(() => {
    if (!loading && user) {
      navigate("/research", { replace: true });
    }
  }, [user, loading, navigate]);

  // Show nothing while we confirm auth state (avoids flash of landing page)
  if (loading || user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-neon-purple border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Ambient glow ── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-5%] left-[30%] w-[500px] h-[500px] rounded-full bg-neon-purple/5 blur-[120px]" />
        <div className="absolute bottom-[10%] right-[10%] w-[400px] h-[400px] rounded-full bg-neon-blue/5 blur-[120px]" />
      </div>

      {/* ── Nav ── */}
      <nav className="relative z-10 flex items-center justify-between px-6 md:px-12 py-4 border-b border-border/20">
        <div className="flex items-center gap-2">
          <DeepDiveLogoIcon size={20} />
          <span className="text-lg font-display font-bold gradient-text">DeepDive</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login">
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground text-sm">
              Log in
            </Button>
          </Link>
          <Link to="/signup">
            <Button size="sm" className="gradient-primary text-primary-foreground glow-purple text-sm px-5 rounded-xl">
              Get started
            </Button>
          </Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative z-10 flex flex-col items-center text-center px-6 pt-20 pb-24 md:pt-32 md:pb-36">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-neon-purple/10 border border-neon-purple/20 text-neon-purple text-xs font-medium mb-6">
            <DeepDiveLogoIcon size={14} /> Powered by Claude AI · Live web search · 7 templates
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold text-foreground leading-tight mb-6 max-w-4xl mx-auto">
            Research anything.
            <br />
            <span className="gradient-text">Instantly.</span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            DeepDive is your AI research assistant — it reads, synthesises, and presents
            comprehensive reports on any topic, complete with citations and an editable outline.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/signup">
              <Button className="gradient-primary text-primary-foreground glow-purple h-12 px-8 text-base font-display font-semibold rounded-2xl gap-2">
                Start free trial <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" className="h-12 px-8 text-base rounded-2xl border-border/40 text-muted-foreground hover:text-foreground">
                Log in to your account
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground/60">
            Free trial included · No credit card required
          </p>
        </motion.div>

        {/* Mock UI preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.7 }}
          className="mt-16 w-full max-w-3xl mx-auto glass rounded-2xl border border-border/30 p-6 md:p-8 text-left"
        >
          <div className="flex items-center gap-2 mb-6">
            <div className="w-2.5 h-2.5 rounded-full bg-destructive/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
            <div className="ml-2 text-xs text-muted-foreground/50 font-mono">deepdive — research</div>
          </div>
          <div className="space-y-3 mb-6">
            <div className="h-3 rounded-full bg-neon-purple/20 w-3/4" />
            <div className="h-3 rounded-full bg-foreground/10 w-full" />
            <div className="h-3 rounded-full bg-foreground/10 w-5/6" />
            <div className="h-3 rounded-full bg-foreground/10 w-4/5" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 mb-6">
            {["Introduction", "Key Findings", "Case Studies", "Analysis", "Implications", "Sources"].map((s) => (
              <div key={s} className="glass rounded-xl px-3 py-2 text-xs text-muted-foreground font-medium flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-neon-purple/60 shrink-0" />
                {s}
              </div>
            ))}
          </div>
          <div className="glass rounded-xl p-3 flex items-center gap-3">
            <div className="flex-1 text-sm text-muted-foreground/40 font-medium">Ask me to research anything...</div>
            <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center shrink-0">
              <Search className="w-3.5 h-3.5 text-primary-foreground" />
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Features ── */}
      <section className="relative z-10 px-6 md:px-12 pb-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">
              Everything you need to research smarter
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              From first question to final export — DeepDive handles the entire research workflow.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map(({ icon: Icon, title, desc, color, glow, badge }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.07 }}
                className="glass rounded-2xl p-5 border border-border/20 hover:border-border/40 transition-colors"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-10 h-10 rounded-xl ${glow} flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 ${color}`} />
                  </div>
                  {badge && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neon-purple/15 text-neon-purple border border-neon-purple/20">
                      {badge}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-display font-semibold text-foreground mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="relative z-10 px-6 md:px-12 pb-24">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">How it works</h2>
            <p className="text-muted-foreground">Four steps from question to insight.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {steps.map(({ n, title, desc }, i) => (
              <motion.div
                key={n}
                initial={{ opacity: 0, x: i % 2 === 0 ? -16 : 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="glass rounded-2xl p-5 border border-border/20 flex gap-4"
              >
                <span className="text-3xl font-display font-bold gradient-text shrink-0 leading-none">{n}</span>
                <div>
                  <h3 className="text-sm font-display font-semibold text-foreground mb-1">{title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section className="relative z-10 px-6 md:px-12 pb-24">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">Simple, honest pricing</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Start free. When you hit your limit, message us on WhatsApp to get an access code and unlock more.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl mx-auto">
            {/* Free tier */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="glass rounded-2xl p-6 border border-border/30"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-display font-bold text-foreground">Free Trial</h3>
                <Lock className="w-4 h-4 text-muted-foreground" />
              </div>
              <p className="text-3xl font-display font-bold text-foreground mb-1">₦0</p>
              <p className="text-xs text-muted-foreground mb-5">No payment needed to start</p>
              <ul className="space-y-2.5">
                {[
                  "1 full research report",
                  "1 AI chat session",
                  "1 PDF / Markdown download",
                  "1 share link",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <Link to="/signup" className="block mt-6">
                <Button variant="outline" className="w-full rounded-xl border-border/40 text-muted-foreground hover:text-foreground h-10 text-sm">
                  Get started free
                </Button>
              </Link>
            </motion.div>

            {/* Paid tiers - Weekly + Monthly stacked */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="glass rounded-2xl p-6 border border-neon-purple/30 relative overflow-hidden space-y-4"
            >
              <div className="absolute inset-0 bg-neon-purple/3 pointer-events-none" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-display font-bold text-foreground">Full Access</h3>
                  <Zap className="w-4 h-4 text-neon-purple" />
                </div>

                {/* Plan pricing row */}
                <div className="flex gap-3 mb-4">
                  <div className="flex-1 rounded-xl bg-background/40 border border-border/30 px-3 py-2.5 text-center">
                    <p className="text-[10px] text-muted-foreground mb-0.5">Weekly</p>
                    <p className="text-lg font-display font-bold gradient-text">₦500</p>
                    <p className="text-[10px] text-muted-foreground">per week</p>
                  </div>
                  <div className="flex-1 rounded-xl bg-neon-purple/10 border border-neon-purple/20 px-3 py-2.5 text-center">
                    <p className="text-[10px] text-neon-purple mb-0.5 font-medium">Monthly · Best value</p>
                    <p className="text-lg font-display font-bold gradient-text">₦1,500</p>
                    <p className="text-[10px] text-muted-foreground">per month</p>
                  </div>
                </div>

                <ul className="space-y-2 mb-5">
                  {[
                    "Unlimited research reports",
                    "Unlimited chat & research follow-ups",
                    "Unlimited downloads & shares",
                    "WhatsApp support",
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-foreground/80">
                      <Check className="w-3.5 h-3.5 text-neon-purple shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                <Link to="/signup" className="block">
                  <Button className="w-full gradient-primary text-primary-foreground glow-purple rounded-xl h-10 text-sm font-semibold">
                    Get access code <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </Link>
                <p className="text-[10px] text-muted-foreground text-center mt-2">
                  Sign up → Settings → Plan → message us on WhatsApp → enter code
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative z-10 px-6 md:px-12 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-2xl mx-auto glass rounded-3xl border border-neon-purple/20 p-10 md:p-14 text-center glow-purple"
        >
          <DeepDiveLogoIcon size={36} className="mx-auto mb-5" />
          <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">
            Ready to dive deep?
          </h2>
          <p className="text-muted-foreground mb-8">
            Free trial included. Unlock full access with an access code anytime.
          </p>
          <Link to="/signup">
            <Button className="gradient-primary text-primary-foreground glow-purple h-12 px-10 text-base font-display font-semibold rounded-2xl gap-2">
              Create free account <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative z-10 border-t border-border/20 px-6 md:px-12 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <DeepDiveLogoIcon size={16} />
          <span className="text-sm font-display font-bold gradient-text">DeepDive</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Shield className="w-3 h-3" /> Your data stays private · Powered by Claude AI
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <Link to="/login" className="hover:text-foreground transition-colors">Log in</Link>
          <Link to="/signup" className="hover:text-foreground transition-colors">Sign up</Link>
        </div>
      </footer>
    </div>
  );
}
