// Pinged daily by Vercel Cron (see vercel.json) to keep the free-tier
// Supabase project from auto-pausing after 7 days of inactivity.
// The URL and anon key are the same public values shipped in the client bundle.
const SUPABASE_URL = "https://rvaajeceqzpysxvttqyk.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2YWFqZWNlcXpweXN4dnR0cXlrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcwNjk2MzYsImV4cCI6MjA5MjY0NTYzNn0.sgFzmNFH6MtVHpaAD74TlWt_Hzx8K-zbw494ni4hYRY";

export default async function handler(_req: any, res: any) {
  try {
    // A real PostgREST query counts as database activity for pause tracking.
    const resp = await fetch(
      `${SUPABASE_URL}/rest/v1/research_sessions?select=id&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    res.status(200).json({
      ok: resp.ok,
      status: resp.status,
      pinged_at: new Date().toISOString(),
    });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e?.message ?? "ping failed" });
  }
}
