import { getStripe, readCustomer } from '../../../lib/stripe.js';
import { makeBackdrop } from '../../../lib/backdrop.js';

export const maxDuration = 45;

export async function POST(req) {
  try {
    // Only active subscribers can use it.
    const customerId = readCustomer(req);
    if (!customerId) return Response.json({ error: 'Subscribe first.' }, { status: 401 });
    const customer = await getStripe().customers.retrieve(customerId);
    if (customer.metadata?.access !== 'active') {
      return Response.json({ error: 'Your subscription is not active.' }, { status: 402 });
    }
    const { style } = await req.json().catch(() => ({}));
    const out = await makeBackdrop(style, process.env.HF_TOKEN);
    if (out.status !== 200) return Response.json({ error: out.error }, { status: out.status });
    return Response.json({ image: out.image });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
  }
}
