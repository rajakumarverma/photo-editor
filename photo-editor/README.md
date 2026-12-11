# AI Product Photo Editor

Upload a photo, remove the background, enhance, download. $5/month plus $0.10 per image.

## 1. Put the code on GitHub
Create a new repository on github.com, choose "uploading an existing file",
and drag in everything inside this folder (the contents, not the folder itself). Commit.

## 2. Deploy on Vercel
vercel.com > Add New > Project > import the repository > add these Environment Variables:

| Name | Value |
|---|---|
| STRIPE_SECRET_KEY | your Sandbox secret key (sk_test_...) |
| COOKIE_SECRET | any long random text you make up |

Deploy and copy your live URL.

## 3. Add the webhook
Stripe Sandbox > search "webhooks" > add a destination (endpoint):
- URL: https://YOUR-APP.vercel.app/api/webhook
- Events: checkout.session.completed, customer.subscription.updated,
  customer.subscription.deleted, invoice.paid, invoice.payment_failed

Copy its signing secret (whsec_...), add it in Vercel as STRIPE_WEBHOOK_SECRET, then **Redeploy**.

## 4. Test
Open the live URL in Chrome. Subscribe with card 4242 4242 4242 4242, any future date, any CVC.
Wait for "Subscription active", upload a photo, download.
Check Stripe: Customers (metadata access = active), the subscription, and the meter.

## Known limits (be ready if judges ask)
- Image processing and the quality check run in the browser, so a skilled user could bypass them.
  A production version would do both on the server.
- No login: the browser that paid is remembered by a cookie.
- Background removal uses @imgly/background-removal, which is AGPL licensed. Check this before selling it.
- The AI model downloads on first use. Process one photo before your demo.
