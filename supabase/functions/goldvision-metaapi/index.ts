import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://aziz5256267.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: cors });
const provisioningBase = "https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai";

async function metaFetch(url: string, token: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: {
      "auth-token": token,
      "Accept": "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  const raw = await response.text();
  let data: any = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
  if (!response.ok) {
    const message = data?.message || data?.error || `MetaApi request failed (${response.status})`;
    throw new Error(message);
  }
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const metaToken = Deno.env.get("METAAPI_TOKEN");
    if (!metaToken) return json({ error: "MetaApi token is not configured yet. Add METAAPI_TOKEN to Supabase Edge Function secrets." }, 503);

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Please sign in again." }, 401);
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: "Your GoldVision session is invalid. Please sign in again." }, 401);

    const admin = createClient(supabaseUrl, serviceKey);
    const body = await req.json();
    const action = String(body.action || "");
    const { data: saved, error: savedError } = await admin
      .from("goldvision_broker_connections")
      .select("metaapi_account_id, server, login_masked")
      .eq("user_id", user.id)
      .maybeSingle();
    if (savedError) throw savedError;

    if (action === "connect") {
      const server = String(body.server || "").trim();
      const login = String(body.login || "").trim();
      const password = String(body.password || "");
      if (!/^[0-9]{4,20}$/.test(login)) return json({ error: "MT5 Login ID must contain digits only." }, 400);
      if (!server || server.length > 120 || !/exness/i.test(server) || !/(demo|trial)/i.test(server)) return json({ error: "For safety, enter an Exness server name that explicitly contains Demo or Trial. Do not connect a Real server." }, 400);
      if (password.length < 4 || password.length > 200) return json({ error: "Enter your MT5 trading password." }, 400);
      if (saved?.metaapi_account_id) return json({ error: "A broker account is already linked. Disconnect it before linking another account." }, 409);

      const create = await metaFetch(`${provisioningBase}/users/current/accounts`, metaToken, {
        method: "POST",
        headers: { "transaction-id": crypto.randomUUID().replaceAll("-", "") },
        body: JSON.stringify({
          login, password, name: `GoldVision Demo ${login.slice(-4)}`,
          server, platform: "mt5", magic: 0, manualTrades: true,
          type: "cloud-g2", keywords: ["Exness"],
          tags: ["goldvision-ai", "demo-only"]
        })
      });
      const accountId = create.id || create._id;
      if (!accountId) return json({ pending: true, details: create, message: "MetaApi accepted the request but has not returned an account ID yet. Check MetaApi account provisioning before retrying." }, 202);

      const { error: insertError } = await admin.from("goldvision_broker_connections").insert({
        user_id: user.id, provider: "metaapi", metaapi_account_id: accountId,
        server, login_masked: `••••${login.slice(-4)}`, account_mode: "demo"
      });
      if (insertError) {
        await metaFetch(`${provisioningBase}/users/current/accounts/${accountId}`, metaToken, { method: "DELETE" }).catch(() => null);
        throw insertError;
      }
      return json({ ok: true, accountId, loginMasked: `••••${login.slice(-4)}`, server, state: create.state || "DEPLOYING", message: "Demo account request submitted. Wait for MetaApi to connect, then press Refresh." }, 201);
    }

    if (!saved?.metaapi_account_id) return json({ error: "No Exness Demo account is connected yet." }, 404);
    const accountId = saved.metaapi_account_id;

    const accounts = await metaFetch(`${provisioningBase}/users/current/accounts?limit=1000`, metaToken);
    const items = Array.isArray(accounts) ? accounts : (accounts.items || []);
    const metaAccount = items.find((a: any) => (a._id || a.id) === accountId);
    if (!metaAccount) return json({ error: "MetaApi account was not found. Reconnect the Demo account." }, 404);
    const region = String(metaAccount.region || "new-york").toLowerCase();
    const clientBase = `https://mt-client-api-v1.${region}.agiliumtrade.ai`;
    const accountInfo = await metaFetch(`${clientBase}/users/current/accounts/${accountId}/account-information?refreshTerminalState=true`, metaToken).catch((e) => ({ _connectionError: e.message }));
    const isDemo = String(accountInfo.type || "").includes("DEMO");

    if (action === "refresh") {
      const positions = await metaFetch(`${clientBase}/users/current/accounts/${accountId}/positions?refreshTerminalState=true`, metaToken).catch((e) => ({ _error: e.message }));
      const orders = await metaFetch(`${clientBase}/users/current/accounts/${accountId}/orders?refreshTerminalState=true`, metaToken).catch(() => []);
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 30 * 24 * 60 * 60 * 1000);
      const historyUrl = `${clientBase}/users/current/accounts/${accountId}/history-deals/time/${encodeURIComponent(startTime.toISOString())}/${encodeURIComponent(endTime.toISOString())}?limit=100`;
      const history = await metaFetch(historyUrl, metaToken).catch((e) => ({ _error: e.message }));
      return json({
        ok: true, connectionStatus: metaAccount.connectionStatus || "UNKNOWN",
        state: metaAccount.state, region, server: saved.server, loginMasked: saved.login_masked,
        account: accountInfo, isDemo, positions: Array.isArray(positions) ? positions : [],
        orders: Array.isArray(orders) ? orders : [],
        history: Array.isArray(history) ? history : [],
        warning: accountInfo._connectionError || null
      });
    }

    if (action === "trade") {
      if (!isDemo) return json({ error: "Safety lock: GoldVision only sends orders after MetaApi confirms this is a DEMO account. Current account type is not verified as DEMO." }, 403);
      if (metaAccount.connectionStatus !== "CONNECTED") return json({ error: `MT5 is not connected yet (${metaAccount.connectionStatus || "unknown"}). Refresh and wait for CONNECTED.` }, 409);
      const side = String(body.side || "").toUpperCase();
      const symbol = String(body.symbol || "XAUUSD").trim().toUpperCase();
      const volume = Number(body.volume);
      const sl = body.stopLoss === "" || body.stopLoss == null ? null : Number(body.stopLoss);
      const tp = body.takeProfit === "" || body.takeProfit == null ? null : Number(body.takeProfit);
      if (!["BUY", "SELL"].includes(side)) return json({ error: "Choose BUY or SELL." }, 400);
      if (!/^[A-Z0-9._-]{2,24}$/.test(symbol)) return json({ error: "Invalid symbol." }, 400);
      if (!Number.isFinite(volume) || volume < 0.01 || volume > 0.05) return json({ error: "For initial Demo testing, volume must be between 0.01 and 0.05 lots." }, 400);
      if (sl !== null && (!Number.isFinite(sl) || sl <= 0)) return json({ error: "Stop Loss must be a positive price." }, 400);
      if (tp !== null && (!Number.isFinite(tp) || tp <= 0)) return json({ error: "Take Profit must be a positive price." }, 400);
      const order: any = { actionType: side === "BUY" ? "ORDER_TYPE_BUY" : "ORDER_TYPE_SELL", symbol, volume };
      if (sl !== null) order.stopLoss = sl;
      if (tp !== null) order.takeProfit = tp;
      const result = await metaFetch(`${clientBase}/users/current/accounts/${accountId}/trade`, metaToken, { method: "POST", body: JSON.stringify(order) });
      return json({ ok: true, result });
    }

    if (action === "close") {
      if (!isDemo) return json({ error: "Safety lock: closing orders is enabled only for a verified Demo account." }, 403);
      if (metaAccount.connectionStatus !== "CONNECTED") return json({ error: "MT5 is not connected." }, 409);
      const positionId = String(body.positionId || "").trim();
      if (!positionId || positionId.length > 40) return json({ error: "Invalid position ID." }, 400);
      const result = await metaFetch(`${clientBase}/users/current/accounts/${accountId}/trade`, metaToken, {
        method: "POST", body: JSON.stringify({ actionType: "POSITION_CLOSE_ID", positionId })
      });
      return json({ ok: true, result });
    }

    if (action === "disconnect") {
      await metaFetch(`${provisioningBase}/users/current/accounts/${accountId}`, metaToken, { method: "DELETE" });
      const { error } = await admin.from("goldvision_broker_connections").delete().eq("user_id", user.id);
      if (error) throw error;
      return json({ ok: true, message: "MetaApi Demo connection removed." });
    }

    return json({ error: "Unsupported action." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected broker integration error." }, 500);
  }
});