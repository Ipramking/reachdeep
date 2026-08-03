-- ════════════════════════════════════════════════════════════════════════════
-- Adds:
--   1. `folder` column on research_sessions for user-defined grouping
--   2. token_usage / cost_cents columns for per-session metering
--   3. trending_topics() RPC — admin-aggregated, PII-stripped trending view
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. Folders ──────────────────────────────────────────────────────────────
ALTER TABLE public.research_sessions
  ADD COLUMN IF NOT EXISTS folder TEXT;

CREATE INDEX IF NOT EXISTS idx_research_sessions_user_folder
  ON public.research_sessions (user_id, folder);

-- ── 2. Token usage / cost metering ──────────────────────────────────────────
ALTER TABLE public.research_sessions
  ADD COLUMN IF NOT EXISTS input_tokens  INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS output_tokens INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_usd      NUMERIC(10, 6) DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_research_sessions_created_at
  ON public.research_sessions (created_at);

-- ── 3. Trending topics RPC ──────────────────────────────────────────────────
-- SECURITY DEFINER so any authenticated user can read aggregated, PII-stripped
-- trending data without bypassing RLS on research_sessions itself.
CREATE OR REPLACE FUNCTION public.trending_topics(days_window INT DEFAULT 7, max_topics INT DEFAULT 10)
RETURNS TABLE (topic TEXT, count BIGINT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    INITCAP(LOWER(TRIM(rs.topic))) AS topic,
    COUNT(DISTINCT rs.user_id)     AS count
  FROM public.research_sessions rs
  WHERE rs.created_at >= NOW() - (days_window || ' days')::INTERVAL
    AND LENGTH(TRIM(rs.topic)) BETWEEN 3 AND 120
  GROUP BY INITCAP(LOWER(TRIM(rs.topic)))
  HAVING COUNT(DISTINCT rs.user_id) >= 2  -- privacy: at least 2 distinct users
  ORDER BY count DESC, topic
  LIMIT max_topics;
$$;

GRANT EXECUTE ON FUNCTION public.trending_topics(INT, INT) TO authenticated, anon;
