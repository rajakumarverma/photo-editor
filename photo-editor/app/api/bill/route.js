import { getStripe, readCustomer, METER_EVENT } from '../../../lib/stripe.js';

export async function POST(req) {
  try {
    const customerId = readCustomer(req);
    if (!customerId) return Response.json({ error: 'Subscribe first.' }, { status: 401 });
    const { imageId } = await req.json().catch(() => ({}));
    if (!/^[a-zA-Z0-9-]{8,60}$/.test(imageId || '')) {
      return Response.json({ error: 'Bad image ID.' }, { status: 400 });
    }
    const stripe = getStripe();
    const customer = await stripe.customers.retrieve(customerId);
    if (customer.metadata?.access !== 'active') {
      return Response.json({ error: 'Your subscription is not active.' }, { status: 402 });
    }
    try {
      await stripe.billing.meterEvents.create({
        event_name: METER_EVENT,
        identifier: `${customerId}_${imageId}`, // same image is billed once
        payload: { stripe_customer_id: customerId, value: '1' },
      });
    } catch (error) {
      if (!/identifier/i.test(error.message)) throw error; // duplicate: already billed
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error(error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
