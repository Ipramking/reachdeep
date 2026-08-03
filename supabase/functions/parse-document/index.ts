// ════════════════════════════════════════════════════════════════════════════
// parse-document — extract plain text from uploaded files (PDF, DOCX, TXT).
//
// Input: { url: string, type?: string, max_chars?: number }
// Output: { text: string, pages?: number, truncated: boolean, type: string }
//
// PDFs are parsed with `unpdf` (pure-JS, Deno-compatible). DOCX is parsed
// via a lightweight zip+xml extractor. Anything we can't parse falls back
// to a plain UTF-8 read with size capped.
// ════════════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const DEFAULT_MAX_CHARS = 60_000;
const MAX_FILE_BYTES   = 25 * 1024 * 1024; // 25 MB safety cap

function inferTypeFromUrl(url: string): "pdf" | "docx" | "txt" | "unknown" {
  const lower = url.toLowerCase().split("?")[0];
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx") || lower.endsWith(".doc")) return "docx";
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return "txt";
  return "unknown";
}

async function extractPdfText(buf: ArrayBuffer): Promise<{ text: string; pages: number }> {
  // unpdf wraps Mozilla's pdf.js — pure JS, runs in Deno.
  const { extractText, getDocumentProxy } = await import("https://esm.sh/unpdf@0.12.1");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  return {
    text: typeof text === "string" ? text : (text as string[]).join("\n\n"),
    pages: totalPages ?? 0,
  };
}

async function extractDocxText(buf: ArrayBuffer): Promise<string> {
  // DOCX = ZIP containing word/document.xml. Unzip, strip tags.
  const { unzipSync, strFromU8 } = await import("https://esm.sh/fflate@0.8.2");
  const files = unzipSync(new Uint8Array(buf));
  const docXml = files["word/document.xml"];
  if (!docXml) throw new Error("Not a valid DOCX (missing document.xml)");
  const xml = strFromU8(docXml);
  // Replace paragraph/line breaks with newlines, strip every other tag.
  return xml
    .replace(/<w:p[ >][^]*?<\/w:p>/g, (m) => m.replace(/<[^>]+>/g, "") + "\n")
    .replace(/<w:br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { url, type: typeHint, max_chars } = await req.json();
    if (!url || typeof url !== "string") {
      return new Response(JSON.stringify({ error: "url is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const docType = (typeHint as any) || inferTypeFromUrl(url);
    const limit = Math.min(Math.max(Number(max_chars) || DEFAULT_MAX_CHARS, 1000), 200_000);

    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Failed to fetch document (${resp.status})`);

    const len = Number(resp.headers.get("content-length") || "0");
    if (len && len > MAX_FILE_BYTES) {
      throw new Error(`Document too large (${(len / 1024 / 1024).toFixed(1)} MB; max 25 MB)`);
    }

    const buf = await resp.arrayBuffer();
    if (buf.byteLength > MAX_FILE_BYTES) {
      throw new Error(`Document too large (${(buf.byteLength / 1024 / 1024).toFixed(1)} MB; max 25 MB)`);
    }

    let text = "";
    let pages: number | undefined;
    let resolvedType: string = docType;

    if (docType === "pdf") {
      const out = await extractPdfText(buf);
      text = out.text;
      pages = out.pages;
    } else if (docType === "docx") {
      text = await extractDocxText(buf);
    } else if (docType === "txt") {
      text = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    } else {
      // Best-effort sniff: try PDF magic bytes first
      const head = new Uint8Array(buf.slice(0, 4));
      const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46;
      if (isPdf) {
        const out = await extractPdfText(buf);
        text = out.text;
        pages = out.pages;
        resolvedType = "pdf";
      } else {
        text = new TextDecoder("utf-8", { fatal: false }).decode(buf);
        resolvedType = "txt";
      }
    }

    text = text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    const truncated = text.length > limit;
    if (truncated) text = text.slice(0, limit) + "\n\n[…truncated]";

    return new Response(
      JSON.stringify({ text, pages, truncated, type: resolvedType, char_count: text.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e: any) {
    console.error("parse-document error:", e);
    return new Response(
      JSON.stringify({ error: e.message || "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
