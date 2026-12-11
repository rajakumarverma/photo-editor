import { getStripe, BASE_PRICE, IMAGE_PRICE } from '../../../lib/stripe.js';

export async function POST(req) {
  try {
    const origin = req.nextUrl.origin;
    const session = await getStripe().checkout.sessions.create({
      mode: 'subscription',
      // A metered price must not have a quantity.
      line_items: [{ price: BASE_PRICE, quantity: 1 }, { price: IMAGE_PRICE }],
      billing_address_collection: 'required',
      success_url: `${origin}/api/confirm?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: origin,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error(error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
