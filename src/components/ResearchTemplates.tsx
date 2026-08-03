import { motion } from "framer-motion";
import { BarChart2, Users, Newspaper, BookOpen, Briefcase, Zap, FlaskConical, GraduationCap } from "lucide-react";

export interface TemplateSection {
  title: string;
  description: string;
}

export interface ResearchTemplate {
  id: string;
  name: string;
  description: string;
  icon: any;
  color: string;
  bg: string;
  topicPlaceholder: string;
  sections: TemplateSection[];
}

export const TEMPLATES: ResearchTemplate[] = [
  {
    id: "lab-report",
    name: "Lab Report",
    description: "Theory to conclusion",
    icon: FlaskConical,
    color: "text-rose-400",
    bg: "bg-rose-400/10 border-rose-400/20",
    topicPlaceholder: "e.g. Ohm's Law experiment",
    sections: [
      { title: "Theory", description: "Explain the scientific principles, laws, and background knowledge underpinning the experiment." },
      { title: "Apparatus & Procedure", description: "List all equipment used and describe the step-by-step experimental method." },
      { title: "Observation & Precaution", description: "Record raw observations made during the experiment and note safety precautions taken." },
      { title: "Result & Analysis", description: "Present data collected (tables, graphs where relevant) and analyse the findings." },
      { title: "Discussion", description: "Interpret the results, compare with theoretical expectations, and explain any anomalies." },
      { title: "Conclusion", description: "Summarise what was proven or disproven, and suggest improvements for future experiments." },
    ],
  },
  {
    id: "market",
    name: "Market Research",
    description: "Size, players & opportunities",
    icon: BarChart2,
    color: "text-neon-blue",
    bg: "bg-neon-blue/10 border-neon-blue/20",
    topicPlaceholder: "e.g. Nigerian fintech market",
    sections: [
      { title: "Market Overview", description: "Define the market boundaries, key segments, and current state of the industry." },
      { title: "Market Size & Growth", description: "Quantify total addressable market, growth rate, and revenue projections." },
      { title: "Key Players & Competition", description: "Identify major competitors, their market share, strengths, and positioning." },
      { title: "Target Audience & Demand", description: "Profile primary customer segments, their needs, and buying behaviour." },
      { title: "Trends & Drivers", description: "Analyse macro trends, technology shifts, and regulatory factors shaping the market." },
      { title: "Opportunities & Gaps", description: "Identify underserved niches, white spaces, and strategic entry points." },
    ],
  },
  {
    id: "competitor",
    name: "Competitor Analysis",
    description: "Strengths, weaknesses & gaps",
    icon: Users,
    color: "text-neon-purple",
    bg: "bg-neon-purple/10 border-neon-purple/20",
    topicPlaceholder: "e.g. Paystack vs Flutterwave",
    sections: [
      { title: "Company Profiles", description: "Background, founding story, ownership, and core business model of each competitor." },
      { title: "Product & Service Comparison", description: "Feature-by-feature comparison of offerings, pricing, and value proposition." },
      { title: "Market Position & Share", description: "Each competitor's market share, geographic reach, and customer base." },
      { title: "Strengths & Weaknesses (SWOT)", description: "Objective assessment of competitive advantages and vulnerabilities." },
      { title: "Marketing & Growth Strategy", description: "How each competitor acquires users, brand positioning, and growth tactics." },
      { title: "Gaps & Differentiation Opportunities", description: "Where the competition falls short and how to differentiate effectively." },
    ],
  },
  {
    id: "news",
    name: "News Briefing",
    description: "What happened & what it means",
    icon: Newspaper,
    color: "text-neon-cyan",
    bg: "bg-neon-cyan/10 border-neon-cyan/20",
    topicPlaceholder: "e.g. CBN naira devaluation July 2025",
    sections: [
      { title: "What Happened", description: "Clear, factual account of the event — who, what, where, and when." },
      { title: "Background & Context", description: "Historical context and events leading up to this development." },
      { title: "Key Stakeholders & Their Reactions", description: "How major parties (government, organisations, public) have responded." },
      { title: "Immediate Impact", description: "Short-term consequences already visible across affected sectors." },
      { title: "Broader Implications", description: "Long-term political, economic, or social effects to watch." },
      { title: "What Happens Next", description: "Likely next steps, decisions expected, and timeline to watch." },
    ],
  },
  {
    id: "academic",
    name: "Literature Review",
    description: "Research, evidence & consensus",
    icon: BookOpen,
    color: "text-emerald-400",
    bg: "bg-emerald-400/10 border-emerald-400/20",
    topicPlaceholder: "e.g. Effects of social media on mental health",
    sections: [
      { title: "Introduction & Scope", description: "Define the research question, scope of review, and inclusion criteria." },
      { title: "Theoretical Framework", description: "Key theories, models, and conceptual frameworks relevant to the topic." },
      { title: "Key Findings from Literature", description: "Synthesise major findings, agreements, and patterns across studies." },
      { title: "Methodologies Used", description: "Overview of research methods employed across the body of literature." },
      { title: "Debates & Contradictions", description: "Areas of disagreement, conflicting evidence, and ongoing debates." },
      { title: "Gaps & Future Research", description: "Understudied areas and recommendations for future investigation." },
    ],
  },
  {
    id: "final-year-project",
    name: "Final Year Project",
    description: "Chapter One — full structure",
    icon: GraduationCap,
    color: "text-indigo-400",
    bg: "bg-indigo-400/10 border-indigo-400/20",
    topicPlaceholder: "e.g. Impact of social media on undergraduate academic performance",
    sections: [
      { title: "Background to the Study", description: "Introduce the topic with relevant history, context, and existing knowledge — establishing why it matters and setting the foundation for the research." },
      { title: "Statement of the Problem", description: "Identify the specific issue, gap, or challenge the research addresses, and justify why it warrants investigation." },
      { title: "Objectives of the Study", description: "State the general objective and specific objectives the researcher intends to achieve through the study." },
      { title: "Research Questions", description: "Present the key questions the study seeks to answer, derived directly from the stated objectives." },
      { title: "Research Hypothesis", description: "Provide testable assumptions or predictions about the relationships between the study's variables." },
      { title: "Significance of the Study", description: "Explain the potential benefits to individuals, organisations, researchers, and society, and how the findings contribute to knowledge or practice." },
      { title: "Scope of the Study", description: "Define the boundaries and limitations of the research — area, population, variables, and time frame covered." },
      { title: "Operational Definition of Terms", description: "Define the key terms and concepts as they are specifically applied within the context of this research." },
      { title: "Organization of the Study", description: "Outline how the work is structured chapter by chapter, giving an overview of the contents of each chapter." },
    ],
  },
  {
    id: "business",
    name: "Business Plan",
    description: "Idea to execution roadmap",
    icon: Briefcase,
    color: "text-amber-400",
    bg: "bg-amber-400/10 border-amber-400/20",
    topicPlaceholder: "e.g. Food delivery app in Lagos",
    sections: [
      { title: "Executive Summary", description: "High-level overview of the business concept, opportunity, and ask." },
      { title: "Problem & Solution", description: "The pain point being solved and how the product/service addresses it." },
      { title: "Market Opportunity", description: "TAM/SAM/SOM analysis and evidence of demand." },
      { title: "Business Model & Revenue", description: "How the business makes money, pricing strategy, and unit economics." },
      { title: "Go-to-Market Strategy", description: "Customer acquisition plan, channels, and initial traction milestones." },
      { title: "Financial Projections", description: "Revenue forecast, cost structure, break-even analysis, and funding needs." },
    ],
  },
  {
    id: "deep-dive",
    name: "Deep Dive",
    description: "Exhaustive 8-section analysis",
    icon: Zap,
    color: "text-neon-purple",
    bg: "bg-gradient-to-r from-neon-purple/10 to-neon-blue/10 border-neon-purple/20",
    topicPlaceholder: "e.g. How blockchain works",
    sections: [
      { title: "Overview & Definition", description: "Clear definition, scope, and why this topic matters today." },
      { title: "Historical Background", description: "Origins, evolution, and key milestones that shaped it." },
      { title: "Core Concepts & Mechanisms", description: "How it works — the fundamental principles, components, and processes." },
      { title: "Current State & Key Players", description: "Who is leading, what exists today, and the current landscape." },
      { title: "Benefits & Advantages", description: "What problems it solves and the value it creates." },
      { title: "Challenges & Limitations", description: "Drawbacks, risks, and barriers to adoption or success." },
      { title: "Real-World Applications & Case Studies", description: "Concrete examples of how it is being used and with what results." },
      { title: "Future Outlook", description: "Trends, predictions, and where this is headed in the next 5-10 years." },
    ],
  },
];

interface Props {
  onSelect: (template: ResearchTemplate) => void;
  selectedId?: string;
}

export default function ResearchTemplates({ onSelect, selectedId }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.3 }}
      className="w-full"
    >
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2.5 px-0.5 font-semibold">
        Not sure where to start? Pick a template
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [&::-webkit-scrollbar]:hidden snap-x snap-mandatory">
        {TEMPLATES.map((t) => {
          const Icon = t.icon;
          const selected = selectedId === t.id;
          return (
            <motion.button
              key={t.id}
              onClick={() => onSelect(t)}
              whileTap={{ scale: 0.97 }}
              className={`snap-start shrink-0 w-36 rounded-2xl border p-3 text-left transition-all ${t.bg} ${
                selected
                  ? "ring-2 ring-neon-purple/60 border-neon-purple/40"
                  : "hover:border-opacity-50 hover:scale-[1.02]"
              }`}
            >
              <Icon className={`w-5 h-5 ${t.color} mb-2`} />
              <p className="text-xs font-display font-bold text-foreground leading-tight mb-0.5">{t.name}</p>
              <p className="text-[10px] text-muted-foreground leading-snug">{t.description}</p>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
