// Makes an empty studio background picture from a text prompt, using Hugging Face.
// The visitor can only pick one of these looks; they never send free text.
export const STYLES = {
  marble: 'a clean white marble countertop with soft window light and a blurred bright room behind',
  wood: 'a warm light oak wooden table with soft morning light and a blurred cosy room behind',
  studio: 'a seamless soft studio paper backdrop with gentle gradient light, like a professional photo studio',
  garden: 'a bright outdoor stone ledge with soft sunlight and blurred green leaves behind',
};

const MODEL = process.env.HF_IMAGE_MODEL || 'black-forest-labs/FLUX.1-schnell';
const MAX_BYTES = 8 * 1024 * 1024;

export async function makeBackdrop(style, token, fetchImpl = fetch) {
  const look = STYLES[style];
  if (!look) return { status: 400, error: 'Unknown style.' };
  if (!token) return { status: 503, error: 'AI backdrop is not set up yet.' };
  const prompt =
    `Photorealistic empty product photography backdrop: ${look}. ` +
    'No products, no objects, no people, no text, no logos. ' +
    'The surface fills the lower half of the picture, with clear empty space in the middle. Soft natural lighting.';
  try {
    const res = await fetchImpl(`https://router.huggingface.co/hf-inference/models/${MODEL}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'image/png', 'x-wait-for-model': 'true' },
      body: JSON.stringify({ inputs: prompt, parameters: { width: 1024, height: 1024 } }),
      signal: AbortSignal.timeout(40000),
    });
    if (res.status === 401 || res.status === 403) return { status: 502, error: 'The AI key is not allowed. Check the Hugging Face token.' };
    if (res.status === 402) return { status: 502, error: 'The free AI credit is used up for this month.' };
    if (res.status === 429 || res.status === 503) return { status: 502, error: 'The AI is busy. Try again in a minute.' };
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.startsWith('image/')) {
      const detail = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
      console.error('Hugging Face error', res.status, MODEL, detail);
      return { status: 502, error: `The AI could not make a backdrop (code ${res.status}). ${detail}`.trim() };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1000 || buf.length > MAX_BYTES) return { status: 502, error: 'The AI returned a bad picture. Try again.' };
    return { status: 200, image: `data:${type.split(';')[0]};base64,${buf.toString('base64')}` };
  } catch (e) {
    return { status: 502, error: 'The AI took too long. Try again.' };
  }
}
