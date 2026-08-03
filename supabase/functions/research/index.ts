import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { tavilySearch, buildTavilyContext } from "../_shared/tavilyRotation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Anthropic-compatible endpoint. Defaults to the real API but can be pointed
// at a compatible gateway (e.g. AgentRouter) by setting ANTHROPIC_BASE_URL.
const ANTHROPIC_BASE = (Deno.env.get("ANTHROPIC_BASE_URL") || "https://api.anthropic.com").replace(/\/$/, "");

// Attachments are uploaded by the client to our own Supabase storage bucket,
// so the only URLs we should ever fetch server-side are public objects in
// that bucket. Without this check, a caller could pass an arbitrary URL and
// turn this edge function into an open SSRF proxy.
function isAllowedAttachmentUrl(url: string): boolean {
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const allowed = new URL(SUPABASE_URL);
    const target = new URL(url);
    return (
      target.protocol === "https:" &&
      target.hostname === allowed.hostname &&
      target.pathname.startsWith("/storage/v1/object/public/research-attachments/")
    );
  } catch {
    return false;
  }
}

async function fetchAsBase64(url: string): Promise<string> {
  if (!isAllowedAttachmentUrl(url)) throw new Error("Attachment URL not allowed");
  const resp = await fetch(url);
  const buf = await resp.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function extractTextFromUrl(url: string): Promise<string> {
  if (!isAllowedAttachmentUrl(url)) throw new Error("Attachment URL not allowed");
  const resp = await fetch(url);
  const text = await resp.text();
  return text.slice(0, 10000);
}

// ── Claude (primary) ─────────────────────────────────────────────────────────

const toolParams = {
  type: "object",
  properties: {
    executive_summary: {
      type: "string",
      description: "A 3-4 paragraph executive summary of key findings",
    },
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "Theme/section title" },
          content: { type: "string", description: "Detailed analysis (3-4 paragraphs with **bold** key terms and bullet lists where helpful). Do NOT include inline citation numbers like [1] or [2] — sources are listed separately." },
        },
        required: ["title", "content"],
      },
    },
    sources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          type: { type: "string", enum: ["article", "paper", "social", "podcast", "report", "book"] },
          url: { type: "string" },
        },
        required: ["title", "type", "url"],
      },
    },
  },
  required: ["executive_summary", "findings", "sources"],
};

async function callClaude(opts: {
  apiKey: string;
  systemPrompt: string;
  userContent: any;
  outlineSections?: { title: string; description: string }[];
}): Promise<any> {
  const { apiKey, systemPrompt, userContent } = opts;

  const body: any = {
    model: "claude-sonnet-4-6",
    max_tokens: 16000,
    system: systemPrompt,
    messages: [{ role: "user", content: userContent }],
    tools: [
      {
        name: "format_research",
        description: "Format the research into a structured document. Call this once with the complete research.",
        input_schema: toolParams,
      },
    ],
    tool_choice: { type: "tool", name: "format_research" },
  };

  const resp = await fetch(`${ANTHROPIC_BASE}/v1/messages`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "authorization": `Bearer ${apiKey}`,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    console.error("Claude error:", resp.status, errText);
    throw new Error(`Claude API error: ${resp.status}`);
  }

  const data = await resp.json();
  const toolUse = data.content?.find((c: any) => c.type === "tool_use");
  if (!toolUse) throw new Error("Claude did not return structured data");
  // Attach usage so the caller can record token counts and cost.
  // claude-sonnet-4 pricing: $3 / MTok input, $15 / MTok output.
  const inputTokens  = data.usage?.input_tokens  ?? 0;
  const outputTokens = data.usage?.output_tokens ?? 0;
  const costUsd = (inputTokens * 3 + outputTokens * 15) / 1_000_000;
  return {
    ...toolUse.input,
    _meta: {
      provider: "claude",
      model: data.model || "claude-sonnet-4-6",
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      cost_usd: Number(costUsd.toFixed(6)),
    },
  };
}

// ── Gemini (fallback) ─────────────────────────────────────────────────────────

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
  let lastResp: Response | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const resp = await fetch(url, options);
    if (resp.ok) return resp;
    lastResp = resp;
    // Don't retry 429 — return immediately so caller can decide what to do
    if (resp.status !== 503 && resp.status !== 500) return resp;
    if (attempt < maxRetries - 1) {
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 6000);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return lastResp!;
}

function inferSourceType(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("arxiv.org") || u.includes(".pdf") || u.includes("doi.org")) return "paper";
  if (u.includes("twitter.com") || u.includes("x.com") || u.includes("reddit.com")) return "social";
  if (u.includes("podcast") || u.includes("spotify.com")) return "podcast";
  return "article";
}

function parseGeminiDraft(text: string, chunks: { title: string; url: string }[]): any {
  const cleaned = text.replace(/^```[a-z]*\n?|```$/gim, "").trim();
  const headerRe = /^##\s+(.+?)\s*$/gm;
  const matches: { index: number; title: string; len: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(cleaned)) !== null) {
    matches.push({ index: m.index, title: m[1].trim(), len: m[0].length });
  }

  let executive_summary = "";
  const findings: { title: string; content: string }[] = [];

  if (matches.length === 0) {
    const paras = cleaned.split(/\n{2,}/);
    executive_summary = paras.slice(0, 3).join("\n\n");
    if (paras.length > 3) findings.push({ title: "Findings", content: paras.slice(3).join("\n\n") });
  } else {
    executive_summary = cleaned.slice(0, matches[0].index).replace(/^#{1,3}\s*Executive Summary\s*\n+/i, "").trim();
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index + matches[i].len;
      const end = i + 1 < matches.length ? matches[i + 1].index : cleaned.length;
      findings.push({ title: matches[i].title, content: cleaned.slice(start, end).trim() });
    }
  }

  const sources = chunks.map((s) => ({ title: s.title, type: inferSourceType(s.url), url: s.url }));
  return { executive_summary, findings, sources };
}

async function callGeminiFallback(opts: {
  apiKey: string;
  systemInstruction: string;
  userParts: any[];
}): Promise<any> {
  const { apiKey, systemInstruction, userParts } = opts;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`;

  // Try grounded first, then non-grounded
  for (const useGrounding of [true, false]) {
    const body: any = {
      contents: [{ role: "user", parts: userParts }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
    };
    if (useGrounding) body.tools = [{ google_search: {} }];

    const resp = await fetchWithRetry(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      console.log(`Gemini ${useGrounding ? "grounded" : "non-grounded"} failed: ${resp.status}`);
      continue;
    }

    const data = await resp.json();
    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
    if (!text) continue;

    const seen = new Set<string>();
    const chunks: { title: string; url: string }[] = [];
    for (const ch of candidate?.groundingMetadata?.groundingChunks || []) {
      if (!ch.web?.uri || seen.has(ch.web.uri)) continue;
      seen.add(ch.web.uri);
      chunks.push({ title: ch.web.title || ch.web.uri, url: ch.web.uri });
    }

    return parseGeminiDraft(text, chunks);
  }

  throw new Error("All AI providers are temporarily unavailable. Please try again in a moment.");
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { topic, attachments, outline } = await req.json();
    if (!topic) {
      return new Response(JSON.stringify({ error: "Topic is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const CLAUDE_API_KEY = Deno.env.get("CLAUDE_API_KEY");
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    // ── Live web search (Tavily — auto-rotating keys) ──
    let searchContext = "";
    let tavilySources: { title: string; type: string; url: string }[] = [];
    {
      const { results, answer } = await tavilySearch(topic, { depth: "advanced", maxResults: 10 });
      searchContext = buildTavilyContext(results, answer);
      tavilySources = results.map((r) => ({
        title: r.title,
        url: r.url,
        type: inferSourceType(r.url),
      }));
    }

    // Build attachment context
    const imageParts: any[] = [];
    let documentContext = "";

    if (attachments && Array.isArray(attachments)) {
      for (const att of attachments) {
        if (att.type?.startsWith("image/")) {
          try {
            const base64 = await fetchAsBase64(att.url);
            imageParts.push({ type: "image", source: { type: "base64", media_type: att.type, data: base64 } });
          } catch (e) { console.error("Image fetch failed:", e); }
        } else if (att.text && typeof att.text === "string" && att.text.trim()) {
          // Frontend pre-parsed the document via the parse-document function.
          const label = att.name ? `"${att.name}"` : `(${att.type})`;
          const meta = [
            att.pages ? `${att.pages} pages` : null,
            att.truncated ? "truncated" : null,
          ].filter(Boolean).join(", ");
          documentContext += `\n\n--- Attached Document ${label}${meta ? ` [${meta}]` : ""} ---\n${att.text}\n--- End ---`;
        } else {
          // Best-effort fallback for plain-text URLs (rare).
          try {
            const text = await extractTextFromUrl(att.url);
            documentContext += `\n\n--- Attached Document (${att.type}) ---\n${text}\n--- End ---`;
          } catch (e) { console.error("Doc fetch failed:", e); }
        }
      }
    }

    const hasImages = imageParts.length > 0;
    const outlineSections = outline?.sections;

    const outlineBlock = outlineSections?.length
      ? `\n\nFOLLOW THIS OUTLINE EXACTLY — one findings section per item in order:\n${outlineSections.map((s: any, i: number) => `${i + 1}. ${s.title} — ${s.description}`).join("\n")}`
      : "\n\nProvide at least 5 distinct thematic findings sections.";

    // ── Try Claude first ──
    if (CLAUDE_API_KEY) {
      try {
        const today = new Date().toISOString().slice(0, 10);

        const systemPrompt = `You are a senior research analyst. Today's date is ${today}.

CRITICAL RULES:
${searchContext ? `- Live web search results are provided in the user message. You MUST base your research primarily on these results. They contain REAL, CURRENT information from the web as of today.
- DO NOT say an event is in the future, cannot be found, or is unknown if it is covered in the search results.
- DO NOT fall back to generic historical patterns when specific search results are available.
- EVERY factual claim must be drawn from the provided search results.` : "- Use your knowledge to produce accurate, well-sourced research."}
- If search results cover a specific named event or incident, write specifically about THAT event — not generalisations.

Output requirements:
- executive_summary: 3-4 substantial paragraphs of key findings from the search results.
- findings: Follow the outline exactly if provided, otherwise at least 5 thematic sections. Each section: 3-4 detailed paragraphs with specific names, dates, locations, and quotes from the sources.
- Use **bold** for key terms.
- INLINE CITATIONS: cite using [1], [2], [3] matching the source index. Place after every factual claim.
- sources: Use the URLs from the search results — these are real, verified links.
- Write in a professional, investigative journalism tone.
${hasImages ? "- Analyze the attached image(s) and make them the subject of the research." : ""}
${documentContext ? "- The user attached documents — incorporate them." : ""}
${outlineBlock}`;

        const userText = [
          `Research topic: "${topic}"`,
          documentContext ? `\nAttached document content:${documentContext}` : "",
          searchContext
            ? `\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\nLIVE WEB SEARCH RESULTS — USE THESE AS YOUR PRIMARY SOURCE:\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n${searchContext}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\nYou MUST write your research based on the real events and facts in the search results above. Do NOT substitute generic knowledge or historical patterns for the specific information provided above.`
            : "",
        ].filter(Boolean).join("");

        const userContent: any[] = [
          ...imageParts,
          { type: "text", text: userText },
        ];

        const research = await callClaude({ apiKey: CLAUDE_API_KEY, systemPrompt, userContent, outlineSections });

        // Prefer real Tavily sources — merge with any Claude-generated ones, deduplicating by URL
        if (tavilySources.length > 0) {
          const seen = new Set(tavilySources.map((s) => s.url));
          const extras = (research.sources || []).filter((s: any) => s.url && !seen.has(s.url));
          research.sources = [...tavilySources, ...extras].slice(0, 12);
        }

        return new Response(JSON.stringify(research), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (e) {
        console.error("Claude failed, falling back to Gemini:", e);
        // Fall through to Gemini
      }
    }

    // ── Gemini fallback ──
    if (!GEMINI_API_KEY) {
      throw new Error("No AI provider configured. Please set CLAUDE_API_KEY or GEMINI_API_KEY.");
    }

    const geminiSystem = `You are a senior research analyst. ${hasImages ? "Analyze the attached image(s) and base the research on what you see." : ""} ${documentContext ? "Read the attached document and incorporate it into the research." : ""}
Write a comprehensive research report.

OUTPUT FORMAT (parsed mechanically):
- Executive summary: 3-4 paragraphs, no heading.
- Body: each section starts with "## Section Title" on its own line.
- Each section: 3-4 paragraphs with **bold** key terms, bullet lists, and [N] inline citations.
- No "Sources" section. No code fences. No H1.
${outlineSections?.length ? `\nFOLLOW THIS OUTLINE — one ## section per item:\n${outlineSections.map((s: any, i: number) => `${i + 1}. ${s.title}: ${s.description}`).join("\n")}` : "\nProvide at least 5 thematic sections."}`;

    const geminiUserParts: any[] = [{ text: `Research topic: "${topic}"${documentContext ? `\n\nDocument:${documentContext}` : ""}` }];

    const research = await callGeminiFallback({
      apiKey: GEMINI_API_KEY,
      systemInstruction: geminiSystem,
      userParts: geminiUserParts,
    });

    // Prefer real Tavily sources — merge with any Gemini grounding sources,
    // deduplicating by URL (mirrors the Claude path above).
    if (tavilySources.length > 0) {
      const seen = new Set(tavilySources.map((s) => s.url));
      const extras = (research.sources || []).filter((s: any) => s.url && !seen.has(s.url));
      research.sources = [...tavilySources, ...extras].slice(0, 12);
    }

    return new Response(JSON.stringify(research), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e: any) {
    console.error("research error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
