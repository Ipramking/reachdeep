import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { tavilySearch } from "../_shared/tavilyRotation.ts";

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
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
  }
  return btoa(binary);
}

async function extractTextFromUrl(url: string): Promise<string> {
  if (!isAllowedAttachmentUrl(url)) throw new Error("Attachment URL not allowed");
  const resp = await fetch(url);
  const text = await resp.text();
  return text.slice(0, 10000);
}

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
  let lastResp: Response | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const resp = await fetch(url, options);
    if (resp.ok) return resp;
    lastResp = resp;
    // Don't retry 429 — return immediately so caller handles it
    if (resp.status !== 503 && resp.status !== 500) return resp;
    if (attempt < maxRetries - 1) {
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 6000);
      console.log(`Gemini ${resp.status}, retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries})`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return lastResp!;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { topic, attachments, provider: providerInput, depth, template_sections } = await req.json();
    const provider = providerInput || "claude";
    const CLAUDE_API_KEY = Deno.env.get("CLAUDE_API_KEY");
    if (!topic) {
      return new Response(JSON.stringify({ error: "Topic is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── If template sections provided, skip AI and return directly ──
    if (template_sections && Array.isArray(template_sections) && template_sections.length > 0) {
      return new Response(JSON.stringify({ sections: template_sections }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Depth: controls how many sections to generate ──
    const sectionCount = depth === "quick" ? "3-4" : depth === "deep" ? "7-9" : "5-7";

    // ── Live search for current context (auto-rotating keys) ──
    let liveContext = "";
    try {
      const { answer } = await tavilySearch(topic, { depth: "basic", maxResults: 5 });
      if (answer) liveContext = `\nCurrent context from the web: ${answer}`;
    } catch (e) { console.error("Tavily outline search failed:", e); }

    // Build multimodal context from attachments
    const userContentParts: any[] = [];
    let documentContext = "";

    if (attachments && Array.isArray(attachments)) {
      for (const att of attachments) {
        const isImage = att.type && (att.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "gif"].includes(String(att.type).toLowerCase()));
        if (isImage) {
          try {
            const base64 = await fetchAsBase64(att.url);
            const mime = att.type.startsWith("image/") ? att.type : `image/${att.type}`;
            userContentParts.push({
              type: "image_url",
              image_url: { url: `data:${mime};base64,${base64}` },
            });
          } catch (e) {
            console.error("Failed to fetch image:", e);
          }
        } else {
          try {
            const text = await extractTextFromUrl(att.url);
            documentContext += `\n\n--- Attached Document (${att.type}) ---\n${text}\n--- End Document ---`;
          } catch (e) {
            console.error("Failed to fetch document:", e);
          }
        }
      }
    }

    const hasImages = userContentParts.length > 0;

    const systemPrompt = `You are a research planner. Given a topic AND any attached images/documents, generate a structured research outline with ${sectionCount} sections. Today's date is ${new Date().toISOString().slice(0, 10)}.

${hasImages ? "IMPORTANT: The user has attached images. CAREFULLY ANALYZE the visual content (objects, scenes, people, text, charts, diagrams, etc.) and base the research outline on what you actually SEE in the images, combined with the user's text prompt." : ""}
${documentContext ? "IMPORTANT: The user has attached documents. READ and USE the document content as the foundation for the research outline." : ""}
${liveContext}

Each section should have a title and a brief description (1-2 sentences) of what it will cover. Think about the most important aspects, different perspectives, and logical flow.

You MUST call the "generate_outline" function with your outline.`;

    const textContent = `Create a detailed research outline based on:
- User prompt: "${topic}"
${hasImages ? "- The attached image(s) (analyze them visually)" : ""}
${documentContext ? `- The attached document content:${documentContext}` : ""}
${liveContext ? `- Current web context: ${liveContext}` : ""}

If images or documents are attached, the research MUST be primarily about what is shown/written in them — the user's text is just additional guidance.`;

    let userMessage: any;
    if (hasImages) {
      userMessage = {
        role: "user",
        content: [{ type: "text", text: textContent }, ...userContentParts],
      };
    } else {
      userMessage = { role: "user", content: textContent };
    }

    const toolParams = {
      type: "object",
      properties: {
        sections: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string", description: "Section title" },
              description: { type: "string", description: "Brief description of what this section covers" },
            },
            required: ["title", "description"],
          },
        },
      },
      required: ["sections"],
    };

    let responseData: any;

    if (provider === "claude" && CLAUDE_API_KEY) {
      // Anthropic with server-side key (supports images via base64)
      const claudeContent: any[] = [{ type: "text", text: textContent }];
      if (attachments && Array.isArray(attachments)) {
        for (const att of attachments) {
          const isImage = att.type && (att.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "gif"].includes(String(att.type).toLowerCase()));
          if (isImage) {
            try {
              const base64 = await fetchAsBase64(att.url);
              const mime = att.type.startsWith("image/") ? att.type : `image/${att.type}`;
              claudeContent.push({
                type: "image",
                source: { type: "base64", media_type: mime, data: base64 },
              });
            } catch (e) {
              console.error("Failed to fetch image for claude:", e);
            }
          }
        }
      }

      const anthropicResponse = await fetch(`${ANTHROPIC_BASE}/v1/messages`, {
        method: "POST",
        headers: {
          "x-api-key": CLAUDE_API_KEY,
          "authorization": `Bearer ${CLAUDE_API_KEY}`,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 2048,
          system: systemPrompt,
          messages: [{ role: "user", content: claudeContent }],
          tools: [
            {
              name: "generate_outline",
              description: "Generate a structured research outline",
              input_schema: toolParams,
            },
          ],
          tool_choice: { type: "tool", name: "generate_outline" },
        }),
      });

      if (!anthropicResponse.ok) {
        const errText = await anthropicResponse.text();
        console.error("Anthropic error:", anthropicResponse.status, errText);
        throw new Error(`Claude API error: ${anthropicResponse.status}`);
      }

      const anthropicData = await anthropicResponse.json();
      const toolUse = anthropicData.content?.find((c: any) => c.type === "tool_use");
      if (!toolUse) throw new Error("Claude did not return structured data");
      responseData = toolUse.input;
    } else {
      const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
      if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured");

      const model = "gemini-flash-latest";

      const jsonSystemPrompt = systemPrompt + `\n\nYou MUST respond with ONLY a valid JSON object in this exact format, no markdown, no explanation:
{
  "sections": [{"title": "string", "description": "string"}]
}`;

      const response = await fetchWithRetry("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GEMINI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: jsonSystemPrompt },
            userMessage,
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again." }), {
            status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: "AI usage limit reached." }), {
            status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const text = await response.text();
        console.error("AI gateway error:", response.status, text);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("AI returned empty response");
      responseData = JSON.parse(content);
    }

    return new Response(JSON.stringify(responseData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("research-outline error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
