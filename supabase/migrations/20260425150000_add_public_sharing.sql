-- Add is_public flag to research_sessions for public sharing
ALTER TABLE public.research_sessions
ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE;

-- Allow anyone (including unauthenticated users) to read sessions marked public
DROP POLICY IF EXISTS "Public can read shared research" ON public.research_sessions;
CREATE POLICY "Public can read shared research"
  ON public.research_sessions
  FOR SELECT
  TO anon, authenticated
  USING (is_public = TRUE);
