import { getStripe, readCustomer } from '../../../lib/stripe.js';

export const maxDuration = 30;

// Only these looks can be asked for. The visitor never sends free text.
const STYLES = {
  marble: 'a clean white marble countertop with soft window light and a blurred bright room behind',
  wood: 'a warm light oak wooden table with soft morning light and a blurred cosy room behind',
  studio: 'a seamless soft studio paper backdrop with gentle gradient light, like a professional photo studio',
  garden: 'a bright outdoor stone ledge with soft sunlight and blurred green leaves behind',
};

const MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';

export async function POST(req) {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return Response.json({ error: 'AI backdrop is not set up yet.' }, { status: 503 });

    // The AI call costs money, so only active subscribers can use it.
    const customerId = readCustomer(req);
    if (!customerId) return Response.json({ error: 'Subscribe first.' }, { status: 401 });
    const customer = await getStripe().customers.retrieve(customerId);
    if (customer.metadata?.access !== 'active') {
      return Response.json({ error: 'Your subscription is not active.' }, { status: 402 });
    }

    const { style } = await req.json().catch(() => ({}));
    const look = STYLES[style];
    if (!look) return Response.json({ error: 'Unknown style.' }, { status: 400 });

    const prompt =
      `A square, photorealistic product photography backdrop: ${look}. ` +
      'The scene is empty: no products, no objects on the surface, no people, no text, no logos. ' +
      'The surface fills the lower half of the picture, with a clear empty space in the middle where a product will be placed. ' +
      'Soft natural lighting, shallow depth of field.';

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Gemini error', res.status, JSON.stringify(data).slice(0, 500));
      const msg = res.status === 429 ? 'The AI is busy (free limit reached). Try again in a minute.' : 'The AI could not make a backdrop. Try again.';
      return Response.json({ error: msg }, { status: 502 });
    }
    const parts = data.candidates?.[0]?.content?.parts || [];
    const img = parts.find((p) => (p.inlineData || p.inline_data)?.data);
    const inline = img && (img.inlineData || img.inline_data);
    if (!inline) return Response.json({ error: 'The AI did not return a picture. Try again.' }, { status: 502 });
    return Response.json({ image: `data:${inline.mimeType || inline.mime_type || 'image/png'};base64,${inline.data}` });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
  }
}
