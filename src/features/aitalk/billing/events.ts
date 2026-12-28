import Stripe from 'stripe';

import { objectId } from './access';

export async function verifyEvent(
  stripe: Stripe,
  raw: string,
  signature: string,
  signing: string,
  live: boolean
) {
  const event = await stripe.webhooks.constructEventAsync(
    raw,
    signature,
    signing,
    300,
    Stripe.createSubtleCryptoProvider()
  );
  if (event.livemode !== live || event.account)
    throw Error('Unexpected Stripe context');
  return event;
}

export async function eventCustomer(stripe: Stripe, event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
    case 'invoice.paid':
    case 'invoice.payment_failed':
    case 'invoice.voided':
    case 'charge.refunded':
      return objectId(event.data.object.customer);
    case 'charge.dispute.created':
    case 'charge.dispute.closed': {
      const charge = event.data.object.charge;
      return objectId(
        (typeof charge === 'string'
          ? await stripe.charges.retrieve(charge)
          : charge
        ).customer
      );
    }
  }
}
