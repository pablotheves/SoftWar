// --- RANKING ONLINE (Supabase via REST, sem SDK) ---
// Regras: nenhuma função lança erro para o jogo, toda chamada desiste após 4 s,
// e sem chaves válidas ou sem rede nada é enviado (o jogo segue com o ranking local).
// Os resultados são sempre objetos { ok: true, ... } ou { ok: false, reason }.

const Online = (() => {
  const TIMEOUT_MS = 4000;
  const NAME_MAX = 12;

  const url = (typeof SUPABASE_URL === "string" ? SUPABASE_URL : "").trim().replace(/\/+$/, "");
  const key = (typeof SUPABASE_ANON_KEY === "string" ? SUPABASE_ANON_KEY : "").trim();

  // Recusa a chave service_role/secret: ela ignoraria as regras do banco.
  function isPrivilegedKey(k) {
    if (k.startsWith("sb_secret_")) return true;
    try {
      const payload = JSON.parse(atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return payload && payload.role === "service_role";
    } catch (e) {
      return false;
    }
  }

  const privileged = isPrivilegedKey(key);
  if (privileged) {
    console.error("[Online] A chave em online-config.js é service_role/secret. Use a chave anon/publishable. Ranking online desativado.");
  }

  const configured =
    /^https:\/\/[^\s/]+$/i.test(url) &&
    key.length > 20 &&
    !/COLE_AQUI/i.test(url + key) &&
    !privileged;

  function isAvailable() {
    return configured && (typeof navigator === "undefined" || navigator.onLine !== false);
  }

  function headers(extra = {}) {
    const h = { apikey: key, "Content-Type": "application/json", ...extra };
    // Chave anon legada é um JWT e vai também no Authorization; a publishable nova, não.
    if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`;
    return h;
  }

  async function request(path, options) {
    if (!configured) return { ok: false, reason: "not_configured" };
    if (!isAvailable()) return { ok: false, reason: "offline" };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${url}/rest/v1/${path}`, { ...options, signal: controller.signal });
      if (!res.ok) return { ok: false, reason: `http_${res.status}` };
      const text = await res.text();
      return { ok: true, data: text ? JSON.parse(text) : null };
    } catch (e) {
      return { ok: false, reason: e && e.name === "AbortError" ? "timeout" : "network" };
    } finally {
      clearTimeout(timer);
    }
  }

  // Mesma limpeza do ranking local; o banco confere de novo com CHECKs.
  function cleanName(raw) {
    const name = String(raw || "").toUpperCase().replace(/[^A-Z0-9 _-]/g, "").trim().slice(0, NAME_MAX);
    return name || "BIT";
  }

  function toRow(r) {
    return {
      id: r && r.id,
      name: cleanName(r && r.name),
      score: Math.max(0, Math.floor(Number(r && r.score) || 0))
    };
  }

  // Envia uma pontuação. Em caso de sucesso devolve o id da linha criada,
  // usado para destacar o jogador mesmo quando há nomes repetidos.
  async function submitScore(name, score) {
    try {
      const body = JSON.stringify({ name: cleanName(name), score: Math.max(0, Math.floor(Number(score) || 0)) });
      const res = await request("scores?select=id", {
        method: "POST",
        headers: headers({ Prefer: "return=representation" }),
        body
      });
      if (!res.ok) return res;
      const row = Array.isArray(res.data) ? res.data[0] : res.data;
      return { ok: true, id: row ? row.id : null };
    } catch (e) {
      return { ok: false, reason: "error" };
    }
  }

  // Busca o top 10 (desempate: quem fez primeiro fica na frente).
  async function fetchTop10() {
    try {
      const res = await request(
        "scores?select=id,name,score&order=score.desc,created_at.asc,id.asc&limit=10",
        { method: "GET", headers: headers() }
      );
      if (!res.ok) return res;
      if (!Array.isArray(res.data)) return { ok: false, reason: "bad_data" };
      return { ok: true, rows: res.data.map(toRow) };
    } catch (e) {
      return { ok: false, reason: "error" };
    }
  }

  return { submitScore, fetchTop10, isAvailable, isConfigured: () => configured };
})();
