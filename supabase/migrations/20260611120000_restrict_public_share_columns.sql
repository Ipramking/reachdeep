-- The "Public can read shared research" policy (added in
-- 20260425150000_add_public_sharing.sql) is a row-level filter only —
-- it does not restrict which COLUMNS anonymous visitors can read from
-- a public research_sessions row. That meant anon could select cost_usd,
-- input_tokens/output_tokens, user_id, outline, folder, etc. for any
-- session marked is_public, even though the share page only needs
-- topic/results/is_public.
--
-- Restrict the `anon` role to just the columns the share page actually uses.
REVOKE SELECT ON public.research_sessions FROM anon;
GRANT SELECT (id, topic, results, is_public) ON public.research_sessions TO anon;
