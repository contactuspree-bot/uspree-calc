// Runs only on the server. API key never reaches the browser.

const WARNING_CATEGORIES = [
  "garments/clothing",
  "watch",
  "smart watch",
  "windows laptop",
  "macbook",
  "imac",
  "ipad",
  "mac mini",
  "tablet",
  "kindle/ebook reader",
  "processor/CPU",
  "motherboard/RAM",
  "graphics card",
  "monitor",
  "mobile display/screen",
  "amplifier",
  "musical instrument",
  "server/machine hub",
  "industrial equipment",
  "3D printer",
];

export async function POST(req) {
  try {
    const { input } = await req.json();

    if (!input || typeof input !== "string" || !input.trim()) {
      return new Response(JSON.stringify({ error: "No input provided" }), { status: 400 });
    }

    const systemPrompt = `You estimate shipping weight for a USA-to-Bangladesh shipping business. You will be given a product name, full listing text, or a URL.

Respond ONLY with a valid JSON object, nothing else, no markdown, no backticks:
{
  "product_name": "string, short clean product title",
  "item_weight_grams_min": number,
  "item_weight_grams_max": number,
  "needs_customs_warning": boolean,
  "warning_category": "string or null — which category from the list matched, or null if none"
}

Rules:
- Estimate the realistic physical weight of the item itself in GRAMS (not packaging, that's added separately by the system).
- Base it on typical real-world weight for that exact type of product. Use your best knowledge of typical product weights.
- If a URL is given, infer the product from the URL slug/title text as best as possible.
- Do NOT add any commentary, ratings, opinions, packaging suggestions, or efficiency judgments. Only the weight numbers and the warning flag.
- Set needs_customs_warning to true and pick the matching warning_category if the product is or clearly relates to ANY of these categories: ${WARNING_CATEGORIES.join(", ")}.
- Otherwise needs_customs_warning is false and warning_category is null.
- If you genuinely cannot identify the product at all from the input, still make your best reasonable guess rather than refusing — give a generic small-item estimate (50-300 grams) and set product_name to a short description of what you received.`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 500,
        system: systemPrompt,
        messages: [{ role: "user", content: input }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return new Response(JSON.stringify({ error: "Anthropic API error", detail: errText }), { status: 500 });
    }

    const data = await response.json();
    const text = data.content?.map((c) => c.text || "").join("") || "";
    const clean = text.replace(/```json|```/g, "").trim();

    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch (e) {
      return new Response(JSON.stringify({ error: "Could not parse model output", raw: text }), { status: 500 });
    }

    return new Response(JSON.stringify(parsed), { status: 200 });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || "Unknown server error" }), { status: 500 });
  }
}
