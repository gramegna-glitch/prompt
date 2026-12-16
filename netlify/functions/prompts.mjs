import { getStore } from "@netlify/blobs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
};

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const store = getStore({ name: "gameprompt-hub", consistency: "strong" });

    // GET: restituisce tutti i prompt ordinati dal piu recente
    if (req.method === "GET") {
      const { blobs } = await store.list({ prefix: "prompt_" });
      const items = await Promise.all(
        blobs.map(async (b) => {
          try {
            return await store.get(b.key, { type: "json" });
          } catch {
            return null;
          }
        })
      );

      const prompts = items
        .filter(Boolean)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

      return new Response(
        JSON.stringify({ ok: true, mode: "netlify-blobs", prompts }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    // POST: salva un nuovo prompt (digitale o da Google Lens)
    if (req.method === "POST") {
      const data = await req.json();

      if (!data || (!data.nome && !data.titolo && !data.promptFinale)) {
        return new Response(
          JSON.stringify({ ok: false, error: "Dati del prompt mancanti." }),
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const id =
        data.id && String(data.id).startsWith("prompt_")
          ? String(data.id)
          : `prompt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const record = {
        id,
        nome: String(data.nome || "").trim(),
        classe: String(data.classe || "").trim(),
        titolo: String(data.titolo || "").trim(),
        genere: String(data.genere || "").trim(),
        stileGrafico: String(data.stileGrafico || "").trim(),
        prospettiva: String(data.prospettiva || "").trim(),
        difficolta: String(data.difficolta || "").trim(),
        ambientazione: String(data.ambientazione || "").trim(),
        protagonista: String(data.protagonista || "").trim(),
        nemici: String(data.nemici || "").trim(),
        obiettivo: String(data.obiettivo || "").trim(),
        meccaniche: String(data.meccaniche || "").trim(),
        punteggio: String(data.punteggio || "").trim(),
        atmosfera: String(data.atmosfera || "").trim(),
        note: String(data.note || "").trim(),
        promptFinale: String(data.promptFinale || "").trim(),
        fonte: data.fonte === "lens" ? "lens" : "digitale",
        createdAt: data.createdAt || new Date().toISOString(),
      };

      await store.setJSON(id, record);

      return new Response(
        JSON.stringify({ ok: true, prompt: record }),
        { status: 201, headers: CORS_HEADERS }
      );
    }

    // DELETE: elimina un prompt per id
    if (req.method === "DELETE") {
      const url = new URL(req.url);
      let id = url.searchParams.get("id");

      if (!id) {
        try {
          const body = await req.json();
          id = body?.id;
        } catch {
          // nessun body JSON
        }
      }

      if (!id) {
        return new Response(
          JSON.stringify({ ok: false, error: "Parametro id mancante." }),
          { status: 400, headers: CORS_HEADERS }
        );
      }

      await store.delete(String(id));

      return new Response(
        JSON.stringify({ ok: true, deleted: String(id) }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    return new Response(
      JSON.stringify({ ok: false, error: "Metodo non supportato." }),
      { status: 405, headers: CORS_HEADERS }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Errore interno Netlify Blobs",
        details: err?.message || String(err),
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
};
