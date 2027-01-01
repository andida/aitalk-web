import 'server-only';

import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

import { SUPABASE_URL } from '../constants';
import { billingSettings, type WebPlan } from '../lib/stripe-plans';
import { checkoutReturn } from '../lib/subscription-flow';
import {
  entitlement,
  isOngoing,
  matchesCheckout,
  matchesPrice,
  usdCheckout,
} from './access';

const table = 'aitalk_stripe_customers';

export function billingService() {
  const settings = billingSettings(process.env);
  if (!settings) return null;
  const config = settings;
  const stripe = new Stripe(config.secret, {
    apiVersion: '2025-08-27.basil',
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 1,
    timeout: 8000,
  });
  const db = createClient(
    SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
  const live = config.live;
  async function customerFor(owner: string): Promise<string | null> {
    const { data, error } = await db
      .from(table)
      .select('customer_id')
      .eq('owner_id', owner)
      .eq('live', live)
      .maybeSingle();
    if (error) throw error;
    return data?.customer_id ?? null;
  }

  async function ensureCustomer(owner: string) {
    const existing = await customerFor(owner);
    if (existing) return existing;
    const customer = await stripe.customers.create(
      { metadata: { aitalk_user: owner } },
      { idempotencyKey: 'aitalk-customer-' + owner }
    );
    const { error } = await db
      .from(table)
      .insert({ owner_id: owner, live, customer_id: customer.id });
    if (error && error.code !== '23505') throw error;
    const id = await customerFor(owner);
    if (!id) throw Error('Customer unavailable');
    return id;
  }

  // A revision collision means another event won. Read Stripe again so delayed
  // or duplicated events cannot roll a refund or renewal back to older state.
  async function reconcile(customer: string) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: row, error } = await db
        .from(table)
        .select('owner_id,revision')
        .eq('customer_id', customer)
        .eq('live', live)
        .maybeSingle();
      if (error) throw error;
      if (!row?.owner_id) return null;
      const subs = await stripe.subscriptions.list({
        customer,
        status: 'all',
        limit: 100,
        expand: ['data.latest_invoice'],
      });
      if (subs.has_more) throw Error('Subscription review needed');
      const ongoing = subs.data.filter(isOngoing);
      let access = null;
      for (const sub of ongoing) {
        const candidate = await entitlement(
          stripe,
          config,
          customer,
          row.owner_id,
          sub
        );
        if (candidate && (!access || candidate.paid_until > access.paid_until))
          access = candidate;
      }
      const { data: updated, error: failure } = await db
        .from(table)
        .update({
          revision: row.revision + 1,
          updated_at: new Date().toISOString(),
          ...(access ?? {
            subscription_id: ongoing[0]?.id ?? null,
            plan_months: null,
            paid_until: null,
            cancel_pending: false,
          }),
        })
        .eq('customer_id', customer)
        .eq('owner_id', row.owner_id)
        .eq('revision', row.revision)
        .select('revision')
        .maybeSingle();
      if (failure) throw failure;
      if (updated)
        return { ongoing: ongoing.length > 0, paid: Boolean(access) };
    }
    throw Error('Concurrent subscription updates');
  }

  async function checkout(owner: string, plan: WebPlan, zh: boolean) {
    const price = config.prices[plan.key];
    const current = await stripe.prices.retrieve(price);
    if (!current.active || !matchesPrice(current, plan, config))
      throw Error('Plan unavailable');
    const customer = await ensureCustomer(owner);
    const until = new Date(Date.now() + 90000).toISOString();
    const { data: lease, error } = await db
      .from(table)
      .update({ checkout_until: until })
      .eq('owner_id', owner)
      .eq('customer_id', customer)
      .lt('checkout_until', new Date().toISOString())
      .select('customer_id')
      .maybeSingle();
    if (error) throw error;
    if (!lease) return { error: 'busy' };
    try {
      const sessions = await stripe.checkout.sessions.list({
        customer,
        status: 'open',
        limit: 10,
      });
      if (sessions.has_more) throw Error('Checkout review needed');
      let resume: string | null = null;
      for (const session of sessions.data) {
        if (
          session.metadata?.aitalk_user !== owner ||
          session.mode !== 'subscription'
        )
          continue;
        if (matchesCheckout(session, plan, price) && session.url && !resume)
          resume = session.url;
        else await stripe.checkout.sessions.expire(session.id);
      }
      const existing = await reconcile(customer);
      if (!existing) throw Error('Unknown customer');
      if (existing.ongoing) return { error: 'existing' };
      if (resume) return { url: resume };
      const base = config.origin + (zh ? '/zh' : '') + '/pricing';
      const session = await stripe.checkout.sessions.create(
        {
          mode: 'subscription',
          ...usdCheckout,
          customer,
          locale: zh ? 'zh' : 'en',
          payment_method_types: ['card'],
          line_items: [{ price, quantity: 1 }],
          metadata: { aitalk_user: owner, price, currency_policy: 'fixed_usd' },
          subscription_data: { metadata: { aitalk_user: owner } },
          client_reference_id: owner,
          success_url: base + checkoutReturn(plan, 'return'),
          cancel_url: base + checkoutReturn(plan, 'cancel'),
          expires_at: Math.floor(Date.now() / 1000) + 2100,
        },
        { idempotencyKey: 'aitalk-checkout-' + crypto.randomUUID() }
      );
      if (!session.url || !matchesCheckout(session, plan, price)) {
        await stripe.checkout.sessions.expire(session.id);
        throw Error('Unexpected Checkout total or currency');
      }
      return { url: session.url };
    } finally {
      await db
        .from(table)
        .update({ checkout_until: new Date(0).toISOString() })
        .eq('customer_id', customer)
        .eq('checkout_until', until);
    }
  }

  async function portal(owner: string, zh: boolean) {
    const customer = await customerFor(owner);
    if (!customer) return { error: 'missing' };
    const session = await stripe.billingPortal.sessions.create({
      customer,
      configuration: config.portal,
      locale: zh ? 'zh' : 'en',
      return_url: config.origin + (zh ? '/zh' : '') + '/pricing?billing=portal',
    });
    return { url: session.url };
  }
  return { config, stripe, customerFor, checkout, portal, reconcile };
}
