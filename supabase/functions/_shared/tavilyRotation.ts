/**
 * Tavily key rotation — cycles through up to 4 API keys automatically.
 *
 * Keys are read from environment variables:
 *   TAVILY_API_KEY  — slot 0  (existing key, always checked first)
 *   TAVILY_KEY_2    — slot 1
 *   TAVILY_KEY_3    — slot 2
 *   TAVILY_KEY_4    — slot 3
 *
 * Rotation state (which key is current, which are exhausted) is persisted
 * in the `key_rotation_state` Postgres table so it's shared across all
 * edge function instances and invocations.
 *
 * When a key returns 429 (rate limit) or 402 (quota exceeded):
 *   → mark it exhausted → move to the next available key
 *
 * When ALL keys are exhausted:
 *   → reset the pool (they may have refilled) → start from slot 0 again
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PROVIDER = "tavily";

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
}

export interface TavilySearchResult {
  results: TavilyResult[];
  answer: string;
}

/* ── helpers ──────────────────────────────────────────────────────────── */

function getAllKeys(): string[] {
  return [
    Deno.env.get("TAVILY_API_KEY"),
    Deno.env.get("TAVILY_KEY_2"),
    Deno.env.get("TAVILY_KEY_3"),
    Deno.env.get("TAVILY_KEY_4"),
  ].filter((k): k is string => typeof k === "string" && k.length > 0);
}

function makeAdmin() {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

interface RotationState {
  current_idx: number;
  exhausted: number[];
}

async function readState(): Promise<RotationState> {
  try {
    const admin = makeAdmin();
    const { data } = await admin
      .from("key_rotation_state")
      .select("current_idx, exhausted")
      .eq("provider", PROVIDER)
      .maybeSingle();
    return {
      current_idx: data?.current_idx ?? 0,
      exhausted: data?.exhausted ?? [],
    };
  } catch {
    return { current_idx: 0, exhausted: [] };
  }
}

async function writeState(state: RotationState): Promise<void> {
  try {
    const admin = makeAdmin();
    await admin.from("key_rotation_state").upsert({
      provider: PROVIDER,
      current_idx: state.current_idx,
      exhausted: state.exhausted,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("key_rotation_state write failed:", e);
  }
}

function nextAvailable(keys: string[], state: RotationState): number | null {
  for (let i = 0; i < keys.length; i++) {
    const idx = (state.current_idx + i) % keys.length;
    if (!state.exhausted.includes(idx)) return idx;
  }
  return null; // all exhausted
}

/* ── main export ──────────────────────────────────────────────────────── */

export async function tavilySearch(
  query: string,
  opts: {
    depth?: "basic" | "advanced";
    maxResults?: number;
    includeAnswer?: boolean;
  } = {}
): Promise<TavilySearchResult> {
  const empty: TavilySearchResult = { results: [], answer: "" };

  const keys = getAllKeys();
  if (keys.length === 0) return empty;

  let state = await readState();

  // If all exhausted, reset pool and try again from scratch
  if (nextAvailable(keys, state) === null) {
    console.log("[Tavily] All keys exhausted — resetting pool");
    state = { current_idx: 0, exhausted: [] };
    await writeState(state);
  }

  // Try each key at most once per call
  for (let attempt = 0; attempt < keys.length; attempt++) {
    const idx = nextAvailable(keys, state);
    if (idx === null) break;

    const key = keys[idx];
    console.log(`[Tavily] Using key slot ${idx + 1}/${keys.length}`);

    try {
      const resp = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: key,
          query,
          search_depth: opts.depth ?? "advanced",
          include_answer: opts.includeAnswer !== false,
          include_raw_content: false,
          max_results: opts.maxResults ?? 8,
        }),
      });

      // Quota / rate-limit — mark exhausted and rotate
      if (resp.status === 429 || resp.status === 402) {
        const bodyText = await resp.text();
        console.warn(`[Tavily] Key slot ${idx + 1} exhausted (${resp.status}): ${bodyText}`);
        state = {
          current_idx: (idx + 1) % keys.length,
          exhausted: [...state.exhausted, idx],
        };
        await writeState(state);
        continue; // try next key
      }

      if (!resp.ok) {
        console.error(`[Tavily] Key slot ${idx + 1} error ${resp.status}`);
        return empty;
      }

      const data = await resp.json();

      // Update current_idx so next call starts from this key (not always 0)
      if (state.current_idx !== idx) {
        state.current_idx = idx;
        await writeState(state);
      }

      return {
        results: (data.results ?? []).map((r: any) => ({
          title: r.title || r.url,
          url: r.url,
          content: (r.content || "").slice(0, 1000),
        })),
        answer: data.answer || "",
      };
    } catch (e) {
      console.error(`[Tavily] Key slot ${idx + 1} network error:`, e);
      // Network error — rotate to next without marking exhausted
      state = { ...state, current_idx: (idx + 1) % keys.length };
      continue;
    }
  }

  return empty;
}

/* ── context builder (shared formatting) ─────────────────────────────── */

export function buildTavilyContext(
  results: TavilyResult[],
  answer: string
): string {
  if (results.length === 0) return "";
  const lines: string[] = ["LIVE WEB SEARCH RESULTS (current, real-time data):"];
  if (answer) lines.push(`Summary: ${answer}\n`);
  results.forEach((r, i) => {
    lines.push(`[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.content}`);
  });
  return lines.join("\n\n");
}
