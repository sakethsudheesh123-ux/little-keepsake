const MODEL = process.env.AI_MODEL || "google/gemini-3.8-flash";
const GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";

const systemPrompt = `You are the creative director of Little Keepsake, an AI scrapbook and collage studio.
Your task is to invent visually rich, physically layered scrapbook page directions — never plain photo grids.
The renderer will use the user's original photos and its own paper/sticker/doodle assets. Never request regeneration or alteration of faces or people.
Return ONLY valid JSON with this exact shape:
{"designs":[{"name":"short design name","concept":"short visual concept","headline":"short page title","caption":"short handwritten note","palette":["#hex","#hex","#hex"],"layoutIndex":0,"decorations":["flower","stars"],"paperLayers":["torn","ledger"],"tape":true,"tapeAngle":-12,"photoOrder":["filename.jpg"]}]}
Return exactly 8 designs. Each must be compositionally different, not just recoloured.
layoutIndex must be an integer 0-7. Use a varied spread of layout indices.
Palette must contain exactly 3 valid hex colours with good contrast.
decorations may only use: flower,doodle,stars,heart,sun,leaf,sparkle,ticket,stamp,label,ribbon.
paperLayers may only use: torn,ledger,note,ticket.
Use a strong mix of torn-paper collage, washi tape, postage stamps, handwritten labels, pressed-flower feeling, doodles, photo booth strips, magazine cutouts, layered scraps, journal ephemera, and expressive editorial typography.
At least 6 of the 8 plans must include 3 or more decorations and 2 or more paperLayers. At least 5 should use tape.
Avoid repeating the same visual idea. Think like an art director creating eight pages from scratch.`;

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    },
    body: JSON.stringify(payload)
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return jsonResponse(405, { error: "Use POST for AI design requests." });
  const apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) return jsonResponse(503, { error: "AI is not configured yet. Add AI_GATEWAY_API_KEY in Netlify environment variables." });

  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch { return jsonResponse(400, { error: "The request was not valid JSON." }); }

  const mode = body.mode === "edit" ? "edit" : "design";
  const images = Array.isArray(body.images) ? body.images.slice(0, 20) : [];
  if (mode === "design" && images.length === 0) return jsonResponse(400, { error: "Add at least one photo first." });
  if (images.some(x => typeof x !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(x) || x.length > 450000)) {
    return jsonResponse(400, { error: "One of the photo previews is too large or uses an unsupported format. Try smaller images." });
  }

  const brief = mode === "edit"
    ? `Revise these eight scrapbook plans according to the user's instruction. Keep eight distinct concepts and preserve useful details unless the instruction changes them.
Current plans: ${JSON.stringify(body.currentDesigns || []).slice(0, 18000)}
User instruction: ${String(body.instruction || "").slice(0, 1200)}`
    : `Create eight different scrapbook design plans for these uploaded photos.
Project title: ${String(body.title || "Untitled memories").slice(0, 100)}
Personal note: ${String(body.note || "").slice(0, 300)}
Creative direction: ${String(body.direction || "surprise").slice(0, 80)}
The images are attached in upload order. Use their visual content to make the eight ideas feel connected to the actual memories, while keeping the compositions dramatically different.`;

  const content = [{ type: "text", text: brief }];
  for (const dataUrl of images) {
    content.push({ type: "image_url", image_url: { url: dataUrl, detail: "low" } });
  }

  try {
    const upstream = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content }
        ],
        temperature: 1.05,
        max_tokens: 4200,
        response_format: { type: "json_object" }
      })
    });
    const raw = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = raw?.error?.message || raw?.message || `AI provider returned ${upstream.status}.`;
      return jsonResponse(502, { error: `AI request failed: ${String(message).slice(0, 280)}` });
    }
    let text = raw?.choices?.[0]?.message?.content;
    if (Array.isArray(text)) text = text.map(part => part.text || "").join("");
    if (typeof text !== "string") return jsonResponse(502, { error: "The AI response was empty. Please try again." });
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(text);
    const designs = Array.isArray(parsed.designs) ? parsed.designs.slice(0, 8) : [];
    if (designs.length < 4) return jsonResponse(502, { error: "The AI did not return enough usable designs. Please try again." });

    const allowedDecor = new Set(["flower","doodle","stars","heart","sun","leaf","sparkle","ticket","stamp","label","ribbon"]);
    const allowedLayers = new Set(["torn","ledger","note","ticket"]);
    const clean = designs.map((d, i) => ({
      name: String(d.name || `Keepsake ${i+1}`).slice(0, 50),
      concept: String(d.concept || "A layered scrapbook composition").slice(0, 100),
      headline: String(d.headline || body.title || "little moments").slice(0, 80),
      caption: String(d.caption || body.note || "a moment to keep").slice(0, 100),
      palette: Array.isArray(d.palette) ? d.palette.slice(0,3).map(c => /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#e9dfd5") : ["#eee2d6","#d7b7a6","#6b5448"],
      layoutIndex: Number.isInteger(d.layoutIndex) ? Math.max(0, Math.min(7, d.layoutIndex)) : i % 8,
      decorations: Array.isArray(d.decorations) ? d.decorations.filter(x => allowedDecor.has(x)).slice(0,9) : ["flower","stars","label"],
      paperLayers: Array.isArray(d.paperLayers) ? d.paperLayers.filter(x => allowedLayers.has(x)).slice(0,4) : ["torn","note"],
      tape: Boolean(d.tape),
      tapeAngle: Number.isFinite(d.tapeAngle) ? Math.max(-35, Math.min(35, d.tapeAngle)) : -12,
      photoOrder: Array.isArray(d.photoOrder) ? d.photoOrder.map(x => String(x).slice(0,120)).slice(0,20) : []
    }));
    return jsonResponse(200, { designs: clean, model: MODEL });
  } catch (error) {
    return jsonResponse(502, { error: `Could not reach the AI service: ${String(error.message || error).slice(0, 220)}` });
  }
};

