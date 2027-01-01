# AITalk Web subscription release

Use the merchant account selected by the owner. The standalone AITalk routes use Supabase Auth. The template payment settings and its webhook do not configure these routes. Keep new orders disabled until the checklist passes.

## Merchant configuration

Create an AITalk Pro product with three fixed, licensed, recurring USD prices. Do this separately in the Stripe sandbox and live account.

| Worker binding | Value |
| --- | --- |
| AITALK_STRIPE_PRICE_MONTH | Price ID for USD 9.99 every month |
| AITALK_STRIPE_PRICE_HALF | Price ID for USD 34.99 every 6 months |
| AITALK_STRIPE_PRICE_YEAR | Price ID for USD 49.99 every year |
| AITALK_STRIPE_PORTAL | Dedicated billing portal configuration ID |
| AITALK_STRIPE_MODE | test or live |
| AITALK_STRIPE_SECRET_KEY | Server API key for this account and mode |
| AITALK_STRIPE_WEBHOOK_SECRET | Signing secret for this endpoint and mode |
| AITALK_STRIPE_TEST_USER | AITalk user UUID allowed in test mode |
| AITALK_STRIPE_CHECKOUT | off until verified, on to allow checkout |

Use secret bindings on Cloudflare Worker `aitalk-web-lp`. Keep credentials out of source, logs, client variables and chat. Keep the existing SUPABASE_SERVICE_ROLE_KEY. The default site is https://aitalk.im. Local sandbox testing can override AITALK_STRIPE_TEST_ORIGIN with an HTTP localhost origin including port.

1. Allow customer creation, reading prices, subscriptions, invoices, invoice payments, payment intents, charges and disputes, creating and expiring Checkout sessions, listing sessions and creating billing portal sessions. Use Stripe's standard hosted domains.
2. Enable payment method updates, invoice history and end-of-period cancellation in the portal. Disable plan changes, discounts and trials. Verify that upcoming renewal emails are enabled for eligible web subscriptions, the upcoming renewal event is set to 7 days and subscribers can reach cancellation instructions from the reminder. Check receipt settings separately.
3. Register a snapshot webhook for this account at https://aitalk.im/api/aitalk/billing/webhook using API version 2025-08-27.basil. Subscribe to the following events.

```text
checkout.session.completed
checkout.session.async_payment_succeeded
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
customer.subscription.paused
customer.subscription.resumed
invoice.paid
invoice.payment_failed
invoice.voided
charge.refunded
charge.dispute.created
charge.dispute.closed
```

## Verification and rollback

1. Verify migration 20261228050000 is recorded in Supabase and the account membership RPC is available. Do not replay an applied migration.
2. In test mode allow only the designated test user. Check that guests and other users still see Apple pricing. Enable checkout for that test user. Verify totals, canceled checkout, repeated clicks, successful card payment, webhook redelivery, return to pricing, billing history, payment failure and cancellation. Test payments must never grant live Pro access.
3. Verify a full refund removes the paid period. Cancel recurring billing separately when necessary. Check existing Apple subscribers cannot start another checkout. Confirm live merchant, prices, currency, portal and signed event delivery before enabling live checkout. Never place a live order to test configuration.
4. Disable checkout before switching modes. Configure live credentials together, verify the disabled state, then set AITALK_STRIPE_CHECKOUT to on only after approval and verification. Keep sandbox work isolated from a running live integration.
5. To pause new orders, set AITALK_STRIPE_CHECKOUT to off. Keep the webhook, portal, API credentials and existing price IDs available for current customers. Existing hosted checkout links can remain usable until expiry. Expire open sessions in Stripe if an immediate stop is required. For failed webhooks, correct the configuration and resend events. Reconciliation reads current Stripe state.
