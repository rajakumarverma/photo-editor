import { getStripe, readCustomer, METER_EVENT } from '../../../lib/stripe.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const customerId = readCustomer(req);
    if (!customerId) return Response.json({ signedIn: false });
    const stripe = getStripe();
    const customer = await stripe.customers.retrieve(customerId);
    const access = customer.metadata?.access || 'waiting';

    let nextInvoice = null;
    let used = null;
    if (access === 'active') {
      try {
        const subs = await stripe.subscriptions.list({ customer: customerId, limit: 1 });
        const preview = await stripe.invoices.createPreview({ customer: customerId, subscription: subs.data[0].id });
        nextInvoice = (preview.total / 100).toFixed(2);
      } catch (error) {
        console.error(error); // The estimate is optional.
      }
      try {
        // Photos used this billing period, from the meter. Optional: the page falls back to its own count.
        const meters = await stripe.billing.meters.list({ limit: 100 });
        const meter = meters.data.find((m) => m.event_name === METER_EVENT);
        const subs = await stripe.subscriptions.list({ customer: customerId, limit: 1 });
        const item = subs.data[0]?.items?.data?.[0];
        const start = item?.current_period_start ?? subs.data[0]?.current_period_start;
        if (meter && start) {
          const end = Math.floor(Date.now() / 60000) * 60 + 60;
          const sums = await stripe.billing.meters.listEventSummaries(meter.id, { customer: customerId, start_time: start, end_time: end });
          used = sums.data.reduce((total, row) => total + (row.aggregated_value || 0), 0);
        }
      } catch (error) {
        console.error(error);
      }
    }
    return Response.json({ signedIn: true, access, email: customer.email, nextInvoice, used });
  } catch (error) {
    console.error(error);
    return Response.json({ signedIn: false, error: error.message }, { status: 500 });
  }
}
