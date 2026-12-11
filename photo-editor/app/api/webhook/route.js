import { getStripe, webhookSecret, syncAccess } from '../../../lib/stripe.js';

const EVENTS = new Set([
  'checkout.session.completed',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
]);

export async function POST(req) {
  const body = await req.text(); // the signature needs the raw body
  let stripe, event;
  try {
    stripe = getStripe();
    event = stripe.webhooks.constructEvent(body, req.headers.get('stripe-signature'), webhookSecret());
  } catch (error) {
    console.error(error);
    return new Response('Invalid signature or missing settings', { status: 400 });
  }
  const customerId = event.data.object.customer;
  if (EVENTS.has(event.type) && customerId) await syncAccess(stripe, customerId);
  return Response.json({ received: true });
}
