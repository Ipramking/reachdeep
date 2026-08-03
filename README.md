# ReachDeep

AI research assistant. Give it a topic and it plans an outline, runs live web search, writes a cited multi-section report, and lets you follow up in chat. Supports image and document attachments as research input, and exports to PDF, Word, and Markdown.

Built as an installable PWA.

## How it works

1. **Outline** — `research-outline` turns your topic (plus any attachments) into a structured set of sections.
2. **Report** — `research` writes an executive summary and one findings section per outline item, grounded in live web results.
3. **Follow-up** — `research-chat` answers follow-up questions in either conversational or research mode.

Every request pulls fresh context from **Tavily** web search before calling the model, so reports cite real, current sources rather than relying on training data alone.

## AI providers

- **Primary: Google Gemini** (`gemini-flash-latest`). Chosen because it has free-tier availability; note `gemini-2.0-flash` does **not** on all keys.
- **Optional: Claude / Anthropic-compatible gateway.** If a `CLAUDE_API_KEY` secret is set, the functions prefer it and send Anthropic-format requests to `ANTHROPIC_BASE_URL` (defaults to `https://api.anthropic.com`; can point at a compatible gateway). With no `CLAUDE_API_KEY`, everything runs on Gemini.
- **Search: Tavily**, with automatic key rotation across `TAVILY_API_KEY` and `TAVILY_KEY_2..4`.

## Tech stack

- **Frontend:** Vite, React 18, TypeScript, Tailwind CSS, shadcn/ui, React Router, `vite-plugin-pwa`
- **Backend:** Supabase — auth, Postgres (RLS), and Deno edge functions
- **Hosting:** Vercel (frontend) + Supabase (functions/DB)

## Local development

Requires Node.js and npm.

```sh
npm install
npm run dev
```

Create a `.env` in the project root (git-ignored):

```sh
VITE_SUPABASE_URL="https://<project-ref>.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="<anon-key>"
VITE_SUPABASE_PROJECT_ID="<project-ref>"
```

These are the public (anon) client values; all privileged access is gated by Row Level Security and the service-role key used only inside edge functions.

## Edge functions

Live in `supabase/functions/`. Core research: `research`, `research-outline`, `research-chat`. Supporting: `parse-document`, `delete-account`, `generate-coupon`, `redeem-coupon`, `get-analytics`, `purge-users`, `elevenlabs-scribe-token`.

Required secrets (set on the Supabase project, not in `.env`):

| Secret | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Primary model |
| `TAVILY_API_KEY` (+ `TAVILY_KEY_2..4`) | Live web search, rotated |
| `CLAUDE_API_KEY` | Optional — enables Claude as primary |
| `ANTHROPIC_BASE_URL` | Optional — override Anthropic endpoint / gateway |

Deploy a function:

```sh
supabase functions deploy research --project-ref <project-ref> --use-api
```

## Deployment

- **Frontend:** `vercel --prod` (Vite build → `dist`).
- **Functions:** `supabase functions deploy <name> --use-api` per function.
- **Keepalive:** `api/keepalive.ts` runs on a daily Vercel cron (see `vercel.json`) to touch the database and keep a free-tier Supabase project from auto-pausing after ~7 days idle.

## Database

Postgres schema and RLS policies live in `supabase/migrations/`. Research is stored in `research_sessions`, where `results`, `sources`, and `outline` are JSONB columns.
