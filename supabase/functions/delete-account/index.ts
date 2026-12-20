// Supabase-hosted server code: never bundle the service-role key into the app.
import { createClient } from "npm:@supabase/supabase-js@2.106.2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const send = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return send(405, { error: "Method not allowed." });
  const authorization = req.headers.get("authorization") || "";
  const token = authorization.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  if (!token) return send(401, { error: "Sign in first." });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return send(503, { error: "Account deletion is not configured." });
    const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
    const auth = createClient(url, anon, options);
    const current = await auth.auth.getUser(token);
    const account = current.data?.user;
    if (current.error || !account || !account.email || account.is_anonymous) return send(401, { error: "Account verification failed." });
    // The target always comes from the verified JWT, never an ID in the body.
    const raw = await req.text();
    if (raw.length > 2000) return send(400, { error: "Invalid request." });
    let body;
    try { body = JSON.parse(raw); } catch { return send(400, { error: "Invalid request." }); }
    if (body?.confirmation !== "DELETE" || typeof body.password !== "string" || body.password.length < 1 || body.password.length > 128) {
      return send(400, { error: "Type DELETE and enter your password." });
    }
    const passwordCheck = await auth.auth.signInWithPassword({ email: account.email, password: body.password });
    if (passwordCheck.error || passwordCheck.data?.user?.id !== account.id) return send(403, { error: "Incorrect current password." });
    const admin = createClient(url, service, options);
    const ready = await admin.rpc("bl_account_deletion_ready");
    if (ready.error || ready.data !== true) return send(503, { error: "Account deletion is not configured. Contact support." });
    // A hard deletion cascades to profiles and feedback (migration prerequisite).
    const result = await admin.auth.admin.deleteUser(account.id, false);
    if (result.error) return send(409, { error: "Account could not be deleted. Contact support." });
    return send(200, { deleted: true });
  } catch {
    // Never log credentials, JWTs, or submitted passwords.
    return send(500, { error: "Account deletion failed. Try again or contact support." });
  }
});
