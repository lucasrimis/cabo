// Cloudflare Pages Function: /turn
// Gera credenciais temporárias (24 h) do servidor de retransmissão TURN da Cloudflare para o modo online.
// Sem ele, jogadores em redes diferentes (ex.: um no Wi-Fi e outro no 4G) muitas vezes não se conseguem ligar.
// A chave secreta fica nas variáveis do projeto (TURN_KEY_ID e TURN_KEY_API_TOKEN), nunca no código do jogo.

// o jogo também é servido em lucasrimis.github.io/cabo, que pede as credenciais a este site
const OTHER_ORIGINS = ["https://lucasrimis.github.io"];

export async function onRequest({ request, env }) {
  const origin = request.headers.get("origin");
  const cors = origin && OTHER_ORIGINS.includes(origin)
    ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET", "vary": "origin" }
    : {};
  const headers = { "content-type": "application/json", "cache-control": "no-store", ...cors };

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "GET") return new Response("method not allowed", { status: 405, headers });

  // só atende o próprio jogo: a página do mesmo site, ou a cópia no GitHub Pages
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && !cors["access-control-allow-origin"]) {
    return new Response("forbidden", { status: 403 });
  }

  const empty = () => new Response(JSON.stringify({ iceServers: [] }), { headers });
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return empty();
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 86400 }),
    });
    if (!r.ok) return empty();
    const j = await r.json();
    // a porta 53 é bloqueada pelos navegadores e só atrasaria a conexão
    const ice = [].concat(j.iceServers || [])
      .map(s => ({ ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) }))
      .filter(s => s.urls.length);
    return new Response(JSON.stringify({ iceServers: ice }), { headers });
  } catch (e) {
    return empty();
  }
}
