import { NextResponse } from 'next/server';
import { getStripe, sign, COOKIE } from '../../../lib/stripe.js';

// Remembers who paid. Access itself is switched on only by the webhook.
export async function GET(req) {
  const res = NextResponse.redirect(new URL('/', req.nextUrl.origin));
  const id = req.nextUrl.searchParams.get('session_id');
  if (!id) return res;
  try {
    const session = await getStripe().checkout.sessions.retrieve(id);
    if (session.status === 'complete' && session.customer) {
      res.cookies.set(COOKIE, sign(session.customer), {
        httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30,
      });
    }
  } catch (error) {
    console.error(error);
  }
  return res;
}
