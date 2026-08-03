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

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
  let lastResp: Response | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const resp = await fetch(url, options);
    if (resp.ok) return resp;
    lastResp = resp;
    if (resp.status !== 503 && resp.status !== 500) return resp;
    if (attempt < maxRetries - 1) {
      await new Promise((r) => setTimeout(r, Math.min(1000 * Math.pow(2, attempt), 6000)));
    }
  }
  return lastResp!;
}

// ── Claude (primary) ─────────────────────────────────────────────────────────

async function callClaude(opts: {
  apiKey: string;
  systemPrompt: string;
  history: { role: string; content: string }[];
  message: string;
  isResearchMode: boolean;
}): Promise<any> {
  const { apiKey, systemPrompt, history, message, isResearchMode } = opts;

  const researchTool = {
    name: "format_research_section",
    description: "Format the follow-up research into structured findings",
    input_schema: {
      type: "object",
      properties: {
        findings: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              content: { type: "string", description: "2-3 paragraphs with [N] inline citations and **bold** key terms" },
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
      required: ["findings", "sources"],
    },
  };

  const messages = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: message },
  ];

  const body: any = {
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    system: systemPrompt,
    messages,
  };

  if (isResearchMode) {
    body.tools = [researchTool];
    body.tool_choice = { type: "tool", name: "format_research_section" };
  }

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

  if (isResearchMode) {
    const toolUse = data.content?.find((c: any) => c.type === "tool_use");
    if (!toolUse) throw new Error("Claude did not return structured research data");
    return { type: "research", data: toolUse.input };
  }

  const textBlock = data.content?.find((c: any) => c.type === "text");
  return { type: "conversation", content: textBlock?.text || "" };
}

// ── Gemini (fallback) ─────────────────────────────────────────────────────────

function inferSourceType(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("arxiv.org") || u.includes(".pdf") || u.includes("doi.org")) return "paper";
  if (u.includes("twitter.com") || u.includes("x.com") || u.includes("reddit.com")) return "social";
  if (u.includes("podcast") || u.includes("spotify.com")) return "podcast";
  return "article";
}

function parseSections(text: string): { title: string; content: string }[] {
  const cleaned = text.replace(/^```[a-z]*\n?|```$/gim, "").trim();
  const headerRe = /^##\s+(.+?)\s*$/gm;
  const matches: { index: number; title: string; len: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(cleaned)) !== null) {
    matches.push({ index: m.index, title: m[1].trim(), len: m[0].length });
  }
  if (matches.length === 0) return [{ title: "Findings", content: cleaned }];

  const findings: { title: string; content: string }[] = [];
  const preamble = cleaned.slice(0, matches[0].index).trim();
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + matches[i].len;
    const end = i + 1 < matches.length ? matches[i + 1].index : cleaned.length;
    let body = cleaned.slice(start, end).trim();
    if (i === 0 && preamble) body = `${preamble}\n\n${body}`;
    findings.push({ title: matches[i].title, content: body });
  }
  return findings;
}

async function callGeminiFallback(opts: {
  apiKey: string;
  systemInstruction: string;
  userText: string;
  historyParts: any[];
  isResearchMode: boolean;
}): Promise<any> {
  const { apiKey, systemInstruction, userText, historyParts, isResearchMode } = opts;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`;

  for (const useGrounding of [true, false]) {
    const body: any = {
      contents: [...historyParts, { role: "user", parts: [{ text: userText }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
    };
    if (useGrounding) body.tools = [{ google_search: {} }];

    const resp = await fetchWithRetry(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!resp.ok) { console.log(`Gemini ${useGrounding ? "grounded" : "plain"} failed: ${resp.status}`); continue; }

    const data = await resp.json();
    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
    if (!text) continue;

    if (isResearchMode) {
      const seen = new Set<string>();
      const sources: any[] = [];
      for (const ch of candidate?.groundingMetadata?.groundingChunks || []) {
        if (!ch.web?.uri || seen.has(ch.web.uri)) continue;
        seen.add(ch.web.uri);
        sources.push({ title: ch.web.title || ch.web.uri, type: inferSourceType(ch.web.uri), url: ch.web.uri });
      }
      return { type: "research", data: { findings: parseSections(text), sources } };
    }

    let content = text;
    const chunks = candidate?.groundingMetadata?.groundingChunks || [];
    if (chunks.length > 0) {
      const seen = new Set<string>();
      const links: string[] = [];
      for (const ch of chunks) {
        if (!ch.web?.uri || seen.has(ch.web.uri)) continue;
        seen.add(ch.web.uri);
        links.push(`- [${ch.web.title || ch.web.uri}](${ch.web.uri})`);
      }
      if (links.length > 0) content += `\n\n**Sources:**\n${links.join("\n")}`;
    }
    return { type: "conversation", content };
  }

  throw new Error("All AI providers temporarily unavailable. Please try again in a moment.");
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, mode, context, history } = await req.json();
    if (!message) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const CLAUDE_API_KEY = Deno.env.get("CLAUDE_API_KEY");
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    const isResearchMode = mode === "research";

    // ── Live web search (auto-rotating keys) ──
    let searchContext = "";
    let tavilySources: { title: string; type: string; url: string }[] = [];
    {
      const { results, answer } = await tavilySearch(message, { depth: "advanced", maxResults: 6 });
      searchContext = buildTavilyContext(results, answer);
      tavilySources = results.map((r) => ({
        title: r.title,
        url: r.url,
        type: r.url.toLowerCase().includes("arxiv") || r.url.includes(".pdf") ? "paper" : "article",
      }));
    }

    const ctxBlock = [
      context?.topic ? `Original research topic: "${context.topic}"` : "",
      context?.summary ? `Executive summary: ${context.summary}` : "",
    ].filter(Boolean).join("\n");

    const recentHistory = (history && Array.isArray(history) ? history.slice(-6) : []);

    // ── Try Claude first ──
    if (CLAUDE_API_KEY) {
      try {
        const today = new Date().toISOString().slice(0, 10);

        const systemPrompt = isResearchMode
          ? `You are a senior research analyst. Today's date is ${today}.
CRITICAL: Live web search results will be provided in the user message. You MUST base your findings on those results — specific names, dates, quotes, and facts from the sources. Do NOT substitute generic knowledge when specific search results are available.
Produce structured findings with **bold** key terms, bullet lists, and inline [N] citations using the provided source URLs.
${ctxBlock}`
          : `You are a helpful research assistant. Today's date is ${today}. Be clear, concise, and helpful. Use markdown formatting where it aids clarity.
${ctxBlock}`;

        const enrichedMessage = searchContext
          ? `${message}\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\nLIVE WEB SEARCH RESULTS — BASE YOUR RESPONSE ON THESE:\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n${searchContext}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\nWrite specifically about the real events and facts shown above.`
          : message;

        const result = await callClaude({
          apiKey: CLAUDE_API_KEY,
          systemPrompt,
          history: recentHistory,
          message: enrichedMessage,
          isResearchMode,
        });

        // Merge Tavily sources into research results
        if (isResearchMode && tavilySources.length > 0 && result.data) {
          const seen = new Set(tavilySources.map((s) => s.url));
          const extras = (result.data.sources || []).filter((s: any) => s.url && !seen.has(s.url));
          result.data.sources = [...tavilySources, ...extras].slice(0, 10);
        }

        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (e) {
        console.error("Claude failed, trying Gemini:", e);
      }
    }

    // ── Gemini fallback ──
    if (!GEMINI_API_KEY) {
      throw new Error("No AI provider configured. Please set CLAUDE_API_KEY or GEMINI_API_KEY.");
    }

    const historyParts = recentHistory.map((m: any) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const geminiSystem = isResearchMode
      ? `You are a senior research analyst. Answer the follow-up question with 2-4 ## sections and [N] inline citations. Use Google Search for grounded results.\n\n${ctxBlock}`
      : `You are a helpful research assistant. Answer clearly with markdown formatting.\n\n${ctxBlock}`;

    const result = await callGeminiFallback({
      apiKey: GEMINI_API_KEY,
      systemInstruction: geminiSystem,
      userText: message,
      historyParts,
      isResearchMode,
    });

    // Merge real Tavily sources into research-mode results (mirrors Claude path).
    if (isResearchMode && tavilySources.length > 0 && result.data) {
      const seen = new Set(tavilySources.map((s) => s.url));
      const extras = (result.data.sources || []).filter((s: any) => s.url && !seen.has(s.url));
      result.data.sources = [...tavilySources, ...extras].slice(0, 10);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e: any) {
    console.error("research-chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
