import Stripe from 'stripe';
import crypto from 'node:crypto';

// Price IDs are not secret. These are your Sandbox prices.
export const BASE_PRICE = 'price_1UlWCDSk29Cy7X6xTq0Ppm04';   // $5 per month
export const IMAGE_PRICE = 'price_1UlXiwSk29Cy7X6x9eqIRAGv';  // $0.10 per image
export const METER_EVENT = 'images_processed';
export const COOKIE = 'pe_customer';

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export function getStripe() {
  return new Stripe(env('STRIPE_SECRET_KEY'));
}

export function webhookSecret() {
  return env('STRIPE_WEBHOOK_SECRET');
}

// A signed cookie, so a visitor cannot type in someone else's customer ID.
function mac(value) {
  return crypto.createHmac('sha256', env('COOKIE_SECRET')).update(value).digest('hex');
}

export function sign(customerId) {
  return `${customerId}.${mac(customerId)}`;
}

export function readCustomer(req) {
  const [id, signature] = (req.cookies.get(COOKIE)?.value || '').split('.');
  if (!id || !signature) return null;
  const expected = Buffer.from(mac(id));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? id : null;
}

// Reads the current state from Stripe, so repeated or out-of-order events are harmless.
export async function syncAccess(stripe, customerId) {
  const subs = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 10 });
  const active = subs.data.some(
    (s) => ['active', 'trialing'].includes(s.status) && s.items.data.some((i) => i.price.id === IMAGE_PRICE)
  );
  await stripe.customers.update(customerId, { metadata: { access: active ? 'active' : 'locked' } });
}
