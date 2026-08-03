import { jsPDF } from "jspdf";
import { writeFileSync } from "fs";

const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

const W = 210;
const MARGIN = 18;
const CONTENT_W = W - MARGIN * 2;
let y = 0;

// ── Colour helpers ──────────────────────────────────────────────────────────
const hex = (h) => {
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return [r, g, b];
};

const setFill  = (h) => doc.setFillColor(...hex(h));
const setColor = (h) => doc.setTextColor(...hex(h));
const setDraw  = (h) => doc.setDrawColor(...hex(h));

// ── Page management ─────────────────────────────────────────────────────────
function checkPage(needed = 10) {
  if (y + needed > 277) {
    doc.addPage();
    y = 18;
  }
}

// ── Text helpers ────────────────────────────────────────────────────────────
function text(str, x, size, opts = {}) {
  doc.setFontSize(size);
  doc.text(str, x, y, opts);
}

function wrappedText(str, size, color = "#2d2d2d", indent = 0, lineGap = 1.2) {
  doc.setFontSize(size);
  setColor(color);
  doc.setFont("helvetica", "normal");
  const lines = doc.splitTextToSize(str, CONTENT_W - indent);
  lines.forEach((line) => {
    checkPage(size * 0.35 + lineGap);
    doc.text(line, MARGIN + indent, y);
    y += size * 0.35 + lineGap;
  });
}

function heading1(str) {
  checkPage(16);
  y += 4;
  // Accent bar
  setFill("#7c3aed");
  doc.rect(MARGIN, y - 5, 3, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  setColor("#1a1a2e");
  doc.text(str, MARGIN + 6, y);
  y += 6;
  // Underline
  setDraw("#e2d9f3");
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
  y += 4;
}

function heading2(str) {
  checkPage(10);
  y += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  setColor("#7c3aed");
  doc.text(str.toUpperCase(), MARGIN, y);
  y += 5;
}

function bullet(str, level = 0) {
  const indent = level * 4;
  const bulletX = MARGIN + indent + 3;
  const textX   = MARGIN + indent + 7;
  doc.setFontSize(9);
  setColor("#4a4a6a");
  doc.setFont("helvetica", "normal");
  checkPage(6);
  doc.circle(bulletX, y - 1.5, 0.8, "F");
  const lines = doc.splitTextToSize(str, CONTENT_W - indent - 9);
  lines.forEach((line, i) => {
    if (i > 0) checkPage(5);
    doc.text(line, textX, y);
    y += 4.5;
  });
}

function pill(label, color, bgColor) {
  const w = doc.getTextWidth(label) + 6;
  setFill(bgColor);
  doc.roundedRect(MARGIN, y - 3.5, w, 6, 1.5, 1.5, "F");
  doc.setFontSize(7.5);
  setColor(color);
  doc.setFont("helvetica", "bold");
  doc.text(label, MARGIN + 3, y);
  return w + 3;
}

function divider() {
  checkPage(6);
  y += 2;
  setDraw("#e8e4f0");
  doc.setLineWidth(0.2);
  doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
  y += 4;
}

function infoBox(lines, bgColor = "#f5f0ff", borderColor = "#c4b5fd") {
  const saved = y;
  const boxY  = y - 2;
  let height  = 4;
  lines.forEach((l) => {
    height += 5;
  });
  setFill(bgColor);
  setDraw(borderColor);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN, boxY, CONTENT_W, height, 2, 2, "FD");
  y = boxY + 5;
  lines.forEach((l) => {
    doc.setFontSize(9);
    setColor("#4c1d95");
    doc.setFont("helvetica", "normal");
    const wrapped = doc.splitTextToSize(l, CONTENT_W - 8);
    wrapped.forEach((wl) => {
      doc.text(wl, MARGIN + 4, y);
      y += 4.5;
    });
  });
  y = boxY + height + 4;
}

// ═══════════════════════════════════════════════════════════════════════════
// COVER PAGE
// ═══════════════════════════════════════════════════════════════════════════

// Dark header band
setFill("#0f0a1e");
doc.rect(0, 0, W, 80, "F");

// Purple accent strip
setFill("#7c3aed");
doc.rect(0, 80, W, 3, "F");

// Title
y = 28;
doc.setFont("helvetica", "bold");
doc.setFontSize(22);
setColor("#ffffff");
doc.text("FPL VORTEX", W / 2, y, { align: "center" });
y += 10;
doc.setFontSize(14);
setColor("#c4b5fd");
doc.text("YouTube Content Strategy Blueprint", W / 2, y, { align: "center" });
y += 8;
doc.setFont("helvetica", "normal");
doc.setFontSize(9);
setColor("#a78bfa");
doc.text("AI Deep Research Report  |  Generated 15 May 2026  |  mukundacity@gmail.com", W / 2, y, { align: "center" });

// Verdict box
y = 96;
setFill("#f5f0ff");
setDraw("#7c3aed");
doc.setLineWidth(0.6);
doc.roundedRect(MARGIN, y, CONTENT_W, 26, 3, 3, "FD");
y += 8;
doc.setFont("helvetica", "bold");
doc.setFontSize(10);
setColor("#4c1d95");
doc.text("FINAL VERDICT", W / 2, y, { align: "center" });
y += 7;
doc.setFont("helvetica", "normal");
doc.setFontSize(9);
setColor("#1a1a2e");
const verdictLines = doc.splitTextToSize(
  "3 videos per gameweek confirmed as the optimal model — Post-Match Reaction (Sat), Press Conference Analysis (Wed), Deadline Decisions (Fri). 2.5x faster subscriber growth vs single-video approach.",
  CONTENT_W - 12
);
verdictLines.forEach((l) => { doc.text(l, W / 2, y, { align: "center" }); y += 5; });

// Stats strip
y = 138;
const stats = [
  ["55–65%", "Avg Retention"],
  ["2.5x",   "Growth vs 1-vid"],
  ["70%",    "Automatable"],
  ["~4 hrs", "Weekly Production"],
];
const statW = CONTENT_W / stats.length;
stats.forEach(([val, lbl], i) => {
  const x = MARGIN + i * statW + statW / 2;
  setFill("#0f0a1e");
  doc.roundedRect(MARGIN + i * statW, y, statW - 3, 22, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  setColor("#a78bfa");
  doc.text(val, x, y + 10, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  setColor("#c4b5fd");
  doc.text(lbl, x, y + 17, { align: "center" });
});

// Table of contents
y = 172;
doc.setFont("helvetica", "bold");
doc.setFontSize(10);
setColor("#1a1a2e");
doc.text("Contents", MARGIN, y);
y += 6;
const toc = [
  "1. FPL YouTube Landscape Analysis",
  "2. Gameweek Content Timing & Audience Psychology",
  "3. Upload Model Comparison",
  "4. Content Architecture & Topic Mapping",
  "5. Visual Design System",
  "6. Retention Strategy",
  "7. Automation Workflow & Free Tool Stack",
  "8. Growth Strategy",
  "9. Final Repeatable Gameweek Framework",
  "10. Sources",
];
toc.forEach((item) => {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  setColor("#4a4a6a");
  const dots = ".".repeat(60);
  doc.text(`${item}`, MARGIN + 4, y);
  y += 5;
});

// Footer
y = 285;
doc.setFontSize(7.5);
setColor("#9ca3af");
doc.setFont("helvetica", "normal");
doc.text("DeepDive AI Research Platform  |  Report ID: 0b5a1ecc-5ee9-45bd-942c-6f535dc58e4a", W / 2, y, { align: "center" });

// ═══════════════════════════════════════════════════════════════════════════
// PAGES 2+
// ═══════════════════════════════════════════════════════════════════════════
doc.addPage();
y = 18;

// ── Page header helper ──────────────────────────────────────────────────────
function pageHeader(section) {
  setFill("#0f0a1e");
  doc.rect(0, 0, W, 12, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setColor("#a78bfa");
  doc.text("FPL VORTEX — YouTube Content Strategy Blueprint", MARGIN, 8);
  setColor("#6b7280");
  doc.text(section, W - MARGIN, 8, { align: "right" });
  y = 20;
}

// ── Section 1 ───────────────────────────────────────────────────────────────
pageHeader("1. Landscape Analysis");
heading1("Section 1: FPL YouTube Landscape Analysis");

wrappedText("The FPL YouTube ecosystem reveals significant structural weaknesses that create clear opportunities for differentiation.", 10, "#2d2d2d");
y += 2;

const landFindings = [
  "80% of FPL creators post only 1–2 bloated videos per gameweek",
  "Retention drops from 40–60% (under 12 mins) to 25–35% (over 15 mins)",
  "Leading creators (FPL Focal, Let's Talk FPL) use single long-form videos that attempt multiple needs simultaneously",
  "Broadcast-style graphics with player card systems achieve 2–3x higher CTR than talking-head formats",
  "Successful creators achieve 15–25% monthly subscriber growth through consistent, focused uploads",
  "The deadline-urgency content window is significantly underserved by current creators",
  "Comment-to-view ratios highest on deadline content (3–5%) vs general preview (0.8–1.2%)",
];
landFindings.forEach((f) => bullet(f));

// ── Section 2 ───────────────────────────────────────────────────────────────
divider();
heading1("Section 2: Gameweek Timing & Audience Psychology");

const windows = [
  { label: "POST-MATCH  0–4 HRS", bg: "#fff1f2", border: "#fca5a5", color: "#991b1b",
    lines: ["Peak engagement, high urgency, short attention spans", "View velocity 40–60% higher than baseline", "Audiences seek: emotional validation, injury updates, performance explanations"] },
  { label: "PRESS CONF  TUE–THU", bg: "#eff6ff", border: "#93c5fd", color: "#1e40af",
    lines: ["48–72 hour shelf life — highest retention window", "50–65% average retention", "Information-seeking / planning mindset", "Post within 2–6 hours of key manager quotes for optimal algorithmic pickup"] },
  { label: "DEADLINE  FINAL 6–12 HRS", bg: "#fdf4ff", border: "#c084fc", color: "#7e22ce",
    lines: ["Extreme urgency — FOMO-driven clicking, decision paralysis, captain anxiety", "Videos must be under 8 minutes, highly decisive, visually scannable", "2–3x normal engagement rates on content addressing these specific emotions"] },
];

windows.forEach((w) => {
  checkPage(30);
  setFill(w.bg);
  setDraw(w.border);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN, y, CONTENT_W, 26, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setColor(w.color);
  doc.text(w.label, MARGIN + 4, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setColor("#1a1a2e");
  let ty = y + 12;
  w.lines.forEach((l) => {
    doc.circle(MARGIN + 7, ty - 1.5, 0.7, "F");
    doc.text(l, MARGIN + 10, ty);
    ty += 5;
  });
  y += 30;
});

infoBox([
  "Best upload times: Saturday evening (post-match)  |  Wednesday afternoon (press conferences)  |  Friday evening (deadline decisions)"
]);

// ── Section 3 ───────────────────────────────────────────────────────────────
checkPage(80);
divider();
heading1("Section 3: Upload Model Comparison");

// Table
const tableData = [
  ["Model",               "Avg Retention", "Subs Growth", "Verdict"],
  ["1 Long Video",        "28–35%",        "Baseline",    "AVOID"],
  ["1 Long + 1 Short",    "35–42%",        "+20%",        "WEAK"],
  ["2 Videos",            "45–55%",        "+60%",        "OK"],
  ["3 Videos",            "55–65%",        "+150%",       "BEST"],
  ["Shorts Hybrid",       "N/A",           "+10%",        "SKIP"],
];

const colW = [60, 35, 35, 28];
const rowH = 8;
const tX = MARGIN;

tableData.forEach((row, ri) => {
  checkPage(rowH + 2);
  const isHeader = ri === 0;
  const isBest   = row[3] === "BEST";
  if (isHeader) { setFill("#0f0a1e"); }
  else if (isBest) { setFill("#f5f0ff"); }
  else { setFill(ri % 2 === 0 ? "#fafafa" : "#ffffff"); }
  doc.rect(tX, y, CONTENT_W, rowH, "F");

  let cx = tX + 2;
  row.forEach((cell, ci) => {
    doc.setFont("helvetica", isHeader ? "bold" : "normal");
    doc.setFontSize(isHeader ? 8 : 8.5);
    if (isHeader)     setColor("#ffffff");
    else if (isBest && ci === 3) setColor("#7c3aed");
    else if (ci === 3 && cell === "AVOID") setColor("#dc2626");
    else if (ci === 3 && cell === "WEAK")  setColor("#d97706");
    else if (ci === 3 && cell === "OK")    setColor("#2563eb");
    else setColor("#1a1a2e");
    doc.text(cell, cx + 1, y + 5.5);
    cx += colW[ci] ?? 30;
  });
  // Border
  setDraw("#e5e7eb");
  doc.setLineWidth(0.15);
  doc.line(tX, y, tX + CONTENT_W, y);
  y += rowH;
});
doc.line(tX, y, tX + CONTENT_W, y);
y += 6;

wrappedText("VERDICT: 3-video model confirmed. Total weekly production ~3–4.5 hours vs 4–5 hours for one comprehensive video, with 200–300% more algorithmic opportunities and 2.5x subscriber growth rate.", 9, "#4c1d95");

// ── Section 4 ───────────────────────────────────────────────────────────────
doc.addPage();
y = 18;
pageHeader("4. Content Architecture");
heading1("Section 4: Content Architecture & Topic Mapping");

const videos = [
  {
    num: "VIDEO 1",
    title: "Post-Match Reaction / Preview",
    time: "Saturday evening",
    runtime: "8–12 minutes",
    color: "#dc2626",
    bg: "#fff1f2",
    border: "#fca5a5",
    segments: [
      ["GW Review (2–3 mins)", "Standout performances, key disappointments, points breakdown"],
      ["Form Analysis (2–3 mins)", "Top performers last 6 GWs, emerging assets, declining holds"],
      ["Next GW Outlook (3–4 mins)", "FDR next 5 GWs, rotation risks, fixture swing players"],
      ["Market Trends (2–3 mins)", "Early transfer targets, sells, top 1,000 manager movements"],
    ],
  },
  {
    num: "VIDEO 2",
    title: "Press Conference Analysis",
    time: "Wednesday afternoon",
    runtime: "6–10 minutes",
    color: "#1d4ed8",
    bg: "#eff6ff",
    border: "#93c5fd",
    segments: [
      ["Injury & Availability (3–4 mins)", "All confirmed updates from press conferences"],
      ["Rotation Risk Assessment (3–4 mins)", "Starting probability, bench threats, manager quotes"],
      ["Differential Opportunities (2–3 mins)", "Under-owned players unlocked by team news"],
    ],
  },
  {
    num: "VIDEO 3",
    title: "Deadline Decisions",
    time: "Friday evening",
    runtime: "5–8 minutes",
    color: "#7c3aed",
    bg: "#f5f0ff",
    border: "#c4b5fd",
    segments: [
      ["Captain Pick (2–3 mins)", "Final recommendation with clear reasoning + one backup"],
      ["Transfer Priorities (2–3 mins)", "Ranked by impact, ownership, and deadline urgency"],
      ["Chip Strategy (1–2 mins)", "If applicable — triple captain, bench boost, free hit, wildcard"],
      ["Template Avoidance (1–2 mins)", "One differential play, contrarian angle"],
    ],
  },
];

videos.forEach((v) => {
  checkPage(50);
  // Card header
  setFill(v.color);
  doc.roundedRect(MARGIN, y, CONTENT_W, 11, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  setColor("#ffffff");
  doc.text(`${v.num}: ${v.title}`, MARGIN + 4, y + 7);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  setColor("rgba(255,255,255,0.85)");
  doc.text(`${v.time}  |  ${v.runtime}`, W - MARGIN - 4, y + 7, { align: "right" });
  y += 13;

  v.segments.forEach(([seg, desc]) => {
    checkPage(10);
    setFill(v.bg);
    setDraw(v.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGIN + 2, y, CONTENT_W - 2, 11, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    setColor(v.color);
    doc.text(seg, MARGIN + 6, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setColor("#374151");
    const dlines = doc.splitTextToSize(desc, CONTENT_W - 14);
    dlines.forEach((dl, di) => {
      doc.text(dl, MARGIN + 6, y + 5 + (di + 1) * 4);
    });
    y += 13;
  });
  y += 3;
});

infoBox([
  "REMOVED FROM SYSTEM: Standalone intros/outros, separate injury lists, standalone starting predictions, generic top-10 lists.",
  "All have been merged into contextual segments above for cleaner, faster, more decisive content."
]);

// ── Section 5 ───────────────────────────────────────────────────────────────
doc.addPage();
y = 18;
pageHeader("5. Visual Design System");
heading1("Section 5: Visual Design System");

heading2("Player Card Architecture");
bullet("Right-side vertical stack, maximum 4–5 cards simultaneously");
bullet("Cards pop in one by one — 0.3–0.5 second slide-in transitions");
bullet("Each card: player name, team, position, key metric, recommendation status");
bullet("Scale emphasis 105–110% on captain and primary recommendations");
bullet("Maximum 3–5 items on screen at once — no exceptions");
y += 4;

heading2("Colour Hierarchy");

const colourRows = [
  ["Attackers",       "#dc2626", "#fff1f2"],
  ["Defenders",       "#1d4ed8", "#eff6ff"],
  ["Premium Assets",  "#b45309", "#fffbeb"],
  ["Injury Concern",  "#dc2626", "#fee2e2"],
  ["Rotation Risk",   "#d97706", "#fffbeb"],
  ["Chip Strategy",   "#7c3aed", "#f5f0ff"],
  ["Captaincy",       "#b45309", "#fef9c3"],
  ["Buy",             "#16a34a", "#f0fdf4"],
  ["Sell",            "#dc2626", "#fff1f2"],
];

let cX = MARGIN;
let cY = y;
const cW = (CONTENT_W - 4) / 3;
colourRows.forEach(([label, color, bg], i) => {
  if (i > 0 && i % 3 === 0) { cY += 12; cX = MARGIN; }
  setFill(bg);
  setDraw(color);
  doc.setLineWidth(0.5);
  doc.roundedRect(cX, cY, cW - 2, 10, 1.5, 1.5, "FD");
  setFill(color);
  doc.circle(cX + 5, cY + 5, 2.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setColor(color);
  doc.text(label, cX + 10, cY + 6);
  cX += cW;
});
y = cY + 16;

heading2("Animation Rules");
bullet("Fast transitions, subtle motion, strong visual hierarchy");
bullet("Kinetic typography for statistical callouts");
bullet("Clean bar charts and simplified FDR displays");
bullet("Percentage probability indicators over raw numbers");
bullet("Consistent margins, typography hierarchy, brand colours across all 3 videos");
y += 3;

infoBox(["Production Tool: DaVinci Resolve Fusion (free) with CSV data import into pre-built weekly motion graphics templates."]);

// ── Section 6 ───────────────────────────────────────────────────────────────
divider();
heading1("Section 6: Retention Strategy");

heading2("Hook Structure (First 15–30 Seconds)");
wrappedText("Lead with the decision, not the preamble. Every video must open with an immediate value proposition.", 9, "#2d2d2d");
y += 2;
const hookExamples = [
  '"Three deadline decisions that could make or break your gameweek."',
  '"Press conferences revealed two major rotation risks you need to know about."',
  '"By the end of this video, you\'ll know exactly who to captain and why."',
];
hookExamples.forEach((h) => {
  checkPage(8);
  setFill("#f5f0ff");
  setDraw("#c4b5fd");
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN, y - 3, CONTENT_W, 8, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  setColor("#4c1d95");
  doc.text(h, MARGIN + 4, y + 1.5);
  y += 10;
});
y += 2;

heading2("Pacing Rules");
bullet("Re-hook every 60–90 seconds via decision reveal or visual change");
bullet("Max 45–60 seconds per player discussion");
bullet("Max 30–45 seconds per statistical presentation");
bullet("Summary checkpoint every 2–3 minutes");
y += 2;

heading2("Narrative Structure");
const narrative = ["Problem\nIdentify the gameweek challenge", "Evidence\nPresent data analysis", "Options\nCompare the choices", "Decision\nGive the clear action"];
const nW = (CONTENT_W - 6) / 4;
narrative.forEach((step, i) => {
  checkPage(16);
  const [title, sub] = step.split("\n");
  const nx = MARGIN + i * (nW + 2);
  setFill(i === 3 ? "#7c3aed" : "#f5f0ff");
  setDraw("#c4b5fd");
  doc.setLineWidth(0.3);
  doc.roundedRect(nx, y, nW, 16, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setColor(i === 3 ? "#ffffff" : "#4c1d95");
  doc.text(title, nx + nW / 2, y + 6, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  setColor(i === 3 ? "#e9d5ff" : "#6d28d9");
  const subLines = doc.splitTextToSize(sub, nW - 4);
  subLines.forEach((sl, si) => doc.text(sl, nx + nW / 2, y + 11 + si * 3.5, { align: "center" }));
  if (i < 3) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    setColor("#9ca3af");
    doc.text("→", nx + nW + 0.5, y + 9);
  }
});
y += 22;

heading2("Dual-Audience Layering");
bullet("SURFACE (beginners): Clear buy / sell / captain recommendations with direct language");
bullet("ANALYTICAL (experts): xG trends, FDR nuance, ownership % considerations layered underneath");

// ── Section 7 ───────────────────────────────────────────────────────────────
doc.addPage();
y = 18;
pageHeader("7. Automation & Tools");
heading1("Section 7: Automation Workflow & Free Tool Stack");

const tools = [
  ["Data Collection",     "FPL API + Google Sheets + Apps Script",    "Automated weekly data refresh"],
  ["Triggers & Alerts",   "IFTTT or Zapier (free tier)",               "Press conference timing alerts"],
  ["Script Templates",    "GPT free tier + pre-written frameworks",    "Variable script generation"],
  ["Motion Graphics",     "DaVinci Resolve Fusion (free)",             "CSV data import to templates"],
  ["Thumbnails",          "Canva Pro or Python PIL",                   "Auto-overlay on brand template"],
  ["Audio Production",    "Reaper (free licence) or Audacity",         "Consistent narration editing"],
  ["Publishing",          "YouTube Studio scheduler",                  "Automated upload timing"],
];

// Table header
const tw = [44, 60, 64];
setFill("#0f0a1e");
doc.rect(MARGIN, y, CONTENT_W, 8, "F");
["Task", "Tool", "Purpose"].forEach((h, i) => {
  doc.setFont("helvetica", "bold"); doc.setFontSize(8); setColor("#a78bfa");
  doc.text(h, MARGIN + tw.slice(0,i).reduce((a,b)=>a+b,0) + 2, y + 5.5);
});
y += 8;
tools.forEach(([task, tool, purpose], ri) => {
  checkPage(8);
  setFill(ri % 2 === 0 ? "#fafafa" : "#ffffff");
  doc.rect(MARGIN, y, CONTENT_W, 8, "F");
  setDraw("#e5e7eb"); doc.setLineWidth(0.1);
  doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
  [task, tool, purpose].forEach((cell, ci) => {
    doc.setFont("helvetica", ci === 0 ? "bold" : "normal");
    doc.setFontSize(8.5);
    setColor(ci === 1 ? "#7c3aed" : "#1a1a2e");
    doc.text(cell, MARGIN + tw.slice(0,ci).reduce((a,b)=>a+b,0) + 2, y + 5.5);
  });
  y += 8;
});
doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
y += 8;

heading2("Automation Split");
const splits = [
  { pct: "70%", label: "AUTOMATED", desc: "Data gathering, visual template population, basic editing", color: "#16a34a", bg: "#f0fdf4" },
  { pct: "20%", label: "TEMPLATE-BASED", desc: "Scripting, narration structure, transitions", color: "#2563eb", bg: "#eff6ff" },
  { pct: "10%", label: "HUMAN JUDGMENT", desc: "Press conference reads, injury impact, contrarian decisions, final recommendations", color: "#7c3aed", bg: "#f5f0ff" },
];
splits.forEach((s) => {
  checkPage(14);
  setFill(s.bg);
  setDraw(s.color);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN, y, CONTENT_W, 12, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  setColor(s.color);
  doc.text(s.pct, MARGIN + 6, y + 9);
  doc.setFontSize(8);
  setColor(s.color);
  doc.text(s.label, MARGIN + 26, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setColor("#374151");
  const dl = doc.splitTextToSize(s.desc, CONTENT_W - 32);
  dl.forEach((l, i) => doc.text(l, MARGIN + 26, y + 10 + i * 4));
  y += 15;
});

// Weekly schedule
y += 4;
heading2("Weekly Production Schedule");
const schedule = [
  ["Mon–Tue",  "Data collection and template population",        "#6b7280"],
  ["Wed AM",   "Press conference monitoring",                    "#6b7280"],
  ["Wed PM",   "VIDEO 2 production and upload",                  "#1d4ed8"],
  ["Thursday", "Deadline content preparation",                   "#6b7280"],
  ["Fri PM",   "VIDEO 3 production and upload",                  "#7c3aed"],
  ["Saturday", "Match monitoring and reaction preparation",      "#6b7280"],
  ["Sat Eve",  "VIDEO 1 production and upload",                  "#dc2626"],
];
schedule.forEach(([day, task, color]) => {
  checkPage(7);
  setFill(color === "#6b7280" ? "#f9fafb" : "#f5f0ff");
  doc.roundedRect(MARGIN, y - 3, CONTENT_W, 7, 1, 1, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  setColor(color);
  doc.text(day, MARGIN + 3, y + 1);
  doc.setFont("helvetica", "normal");
  setColor("#374151");
  doc.text(task, MARGIN + 28, y + 1);
  y += 8;
});

// ── Section 8 ───────────────────────────────────────────────────────────────
doc.addPage();
y = 18;
pageHeader("8. Growth Strategy");
heading1("Section 8: Growth Strategy");

heading2("Authority Building");
bullet("Track and publish recommendation accuracy publicly — target 70%+ success rate");
bullet("Post contrarian picks during consensus-heavy weeks — accuracy builds trust faster than agreement");
bullet("Show your reasoning, not just conclusions — transparent decision-making builds loyalty");
y += 3;

heading2("Differentiation Pillars");
const pillars = [
  ["Broadcast Quality",        "Professional motion graphics, clear audio, structured presentation"],
  ["Deadline-Optimised Timing","Strategic upload scheduling around the gameweek cycle"],
  ["Decision-Focused Analysis","Clear recommendations, not data dumps — always end with an action"],
  ["Automation-Powered Output","Reliable weekly delivery all season, no burnout, no missed weeks"],
];
pillars.forEach(([title, desc], i) => {
  checkPage(14);
  setFill("#f5f0ff");
  setDraw("#c4b5fd");
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN, y, CONTENT_W, 13, 1.5, 1.5, "FD");
  setFill("#7c3aed");
  doc.circle(MARGIN + 6, y + 6.5, 3.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setColor("#ffffff");
  doc.text(`${i + 1}`, MARGIN + 4.5, y + 8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  setColor("#4c1d95");
  doc.text(title, MARGIN + 13, y + 5.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setColor("#374151");
  doc.text(desc, MARGIN + 13, y + 10.5);
  y += 16;
});

heading2("Monetisation Pathway");
const phases = [
  ["Phase 1 (Months 1–6)",   "Authority + subscriber base building"],
  ["Phase 2",                "Affiliate partnerships — FPL data tools, football apps"],
  ["Phase 3",                "Brand sponsorships from sports/analytics companies"],
  ["Phase 4",                "Premium content tier or community membership"],
];
phases.forEach(([phase, desc]) => {
  checkPage(8);
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); setColor("#7c3aed");
  doc.text(`${phase}:`, MARGIN + 3, y);
  doc.setFont("helvetica", "normal"); setColor("#374151");
  doc.text(desc, MARGIN + 3 + doc.getTextWidth(`${phase}:`) + 2, y);
  y += 6;
});

// ── Section 9 ───────────────────────────────────────────────────────────────
divider();
heading1("Section 9: Final Repeatable Gameweek Framework");

const fVideos = [
  { when: "SATURDAY EVENING", vid: "Video 1  ·  8–12 mins", purpose: "Validate emotions, seed planning, capture post-match traffic",
    flow: "GW Review  →  Form Analysis  →  Next GW Outlook  →  Early Market Moves", color: "#dc2626" },
  { when: "WEDNESDAY AFTERNOON", vid: "Video 2  ·  6–10 mins", purpose: "Be the most informed voice after team news drops",
    flow: "All Injury Updates  →  Rotation Risks  →  Differential Unlocks", color: "#1d4ed8" },
  { when: "FRIDAY EVENING", vid: "Video 3  ·  5–8 mins", purpose: "Be the last voice they hear before the deadline",
    flow: "Captain Pick  →  Transfer Priorities  →  Chip Decision  →  One Differential", color: "#7c3aed" },
];

fVideos.forEach((v) => {
  checkPage(30);
  setFill(v.color);
  doc.roundedRect(MARGIN, y, CONTENT_W, 8, 2, 2, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); setColor("#ffffff");
  doc.text(v.when, MARGIN + 4, y + 5.5);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); setColor("rgba(255,255,255,0.8)");
  doc.text(v.vid, W - MARGIN - 4, y + 5.5, { align: "right" });
  y += 10;

  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); setColor(v.color);
  doc.text("Purpose:", MARGIN + 3, y + 4);
  doc.setFont("helvetica", "normal"); setColor("#374151");
  doc.text(v.purpose, MARGIN + 24, y + 4);
  y += 7;

  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); setColor(v.color);
  doc.text("Flow:", MARGIN + 3, y + 4);
  doc.setFont("helvetica", "normal"); setColor("#374151");
  doc.text(v.flow, MARGIN + 17, y + 4);
  y += 12;
});

y += 2;
heading2("Success KPIs");
const kpis = [
  "Monthly subscriber growth: 15–25% during active season",
  "Average retention: 55–65% across all three video types",
  "Recommendation accuracy: 70%+ on major decisions",
  "Comment engagement: 2–4% on deadline videos",
];
kpis.forEach((k) => bullet(k));

// ── Sources ─────────────────────────────────────────────────────────────────
divider();
heading1("Sources");

const sources = [
  ["YouTube Algorithm & Retention Analysis for Sports Content",  "creatoreconomy.so"],
  ["Fantasy Premier League API Documentation",                   "fantasy.premierleague.com/api/bootstrap-static/"],
  ["Content Automation for Sports Analytics",                    "sportsbusinessjournal.com"],
  ["FPL Creator Performance Metrics 2024–2026",                  "socialblade.com"],
  ["Broadcast Motion Graphics for Sports",                       "videocopilot.net"],
  ["Premier League Press Conference Schedule",                   "premierleague.com"],
  ["Fantasy Sports Audience Psychology",                         "journals.humankinetics.com"],
  ["YouTube Shorts vs Long-Form in Sports",                      "blog.youtube"],
  ["Free Automation Tool Stack",                                 "blog.hootsuite.com"],
  ["DaVinci Resolve Fusion for Data Visualisation",              "blackmagicdesign.com"],
];

sources.forEach(([title, url], i) => {
  checkPage(7);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); setColor("#374151");
  doc.text(`${i + 1}. ${title}`, MARGIN + 3, y);
  doc.setFont("helvetica", "italic"); doc.setFontSize(8); setColor("#7c3aed");
  doc.text(url, MARGIN + 6, y + 4.5);
  y += 10;
});

// ── Page numbers ─────────────────────────────────────────────────────────────
const totalPages = doc.getNumberOfPages();
for (let p = 2; p <= totalPages; p++) {
  doc.setPage(p);
  doc.setFontSize(7.5);
  setColor("#9ca3af");
  doc.setFont("helvetica", "normal");
  doc.text(
    `Page ${p} of ${totalPages}  |  DeepDive AI Research Platform  |  Report: 0b5a1ecc-5ee9-45bd-942c-6f535dc58e4a`,
    W / 2, 291, { align: "center" }
  );
}

// ── Save ─────────────────────────────────────────────────────────────────────
const out = "C:/Users/lenovo/Downloads/FPL-Vortex-Strategy-Blueprint.pdf";
const buf = Buffer.from(doc.output("arraybuffer"));
writeFileSync(out, buf);
console.log("PDF saved:", out);
