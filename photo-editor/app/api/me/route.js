import { getStripe, readCustomer } from '../../../lib/stripe.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const customerId = readCustomer(req);
    if (!customerId) return Response.json({ signedIn: false });
    const stripe = getStripe();
    const customer = await stripe.customers.retrieve(customerId);
    const access = customer.metadata?.access || 'waiting';

    let nextInvoice = null;
    if (access === 'active') {
      try {
        const subs = await stripe.subscriptions.list({ customer: customerId, limit: 1 });
        const preview = await stripe.invoices.createPreview({ customer: customerId, subscription: subs.data[0].id });
        nextInvoice = (preview.total / 100).toFixed(2);
      } catch (error) {
        console.error(error); // The estimate is optional.
      }
    }
    return Response.json({ signedIn: true, access, email: customer.email, nextInvoice });
  } catch (error) {
    console.error(error);
    return Response.json({ signedIn: false, error: error.message }, { status: 500 });
  }
}
