import 'server-only';

import { webPlan } from '../lib/stripe-plans';
import { createAitalkServerClient } from '../supabase/server';
import { billingService } from './service';

export function json(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
export async function billingRequest(
  request: Request,
  action: 'status' | 'portal' | 'checkout' | 'refresh'
) {
  try {
    const service = billingService();
    if (!service)
      return json({ enabled: false }, action === 'status' ? 200 : 503);
    const { config } = service;
    if (
      action !== 'status' &&
      (request.headers.get('origin') !== config.origin ||
        request.headers.get('x-aitalk-billing') !== '1' ||
        request.headers.get('sec-fetch-site') === 'cross-site')
    )
      return json({ error: 'origin' }, 403);
    const client = await createAitalkServerClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!config.live && user?.id !== config.testOwner)
      return json({ enabled: false }, action === 'status' ? 200 : 403);
    if (!user)
      return action === 'status'
        ? json({ enabled: config.enabled, guest: true })
        : json({ error: 'login' }, 401);
    const body =
      action === 'status' ? null : await request.json().catch(() => null);
    const zh = body?.locale === 'zh';
    if (action === 'portal') return json(await service.portal(user.id, zh));
    const customer = await service.customerFor(user.id);
    let sandboxPaid = false;
    if (action === 'refresh' && customer) {
      const state = await service.reconcile(customer);
      sandboxPaid = !config.live && Boolean(state?.paid);
    }
    const { data, error } = await client.rpc('my_aitalk_membership');
    if (
      error ||
      data?.owner !== user.id ||
      !['active', 'free', 'unknown'].includes(data.status)
    )
      throw Error('Membership unavailable');
    if (action === 'checkout') {
      if (!config.enabled) return json({ error: 'disabled' }, 503);
      const plan = webPlan(body?.plan);
      if (!plan) return json({ error: 'plan' }, 400);
      if (data.status !== 'free')
        return json(
          { error: data.status === 'active' ? 'existing' : 'unknown' },
          409
        );
      return json(await service.checkout(user.id, plan, zh));
    }
    return json({
      enabled: config.enabled,
      customer: !!customer,
      status: data.status,
      web: data.provider === 'stripe',
      ...(data.status === 'active' &&
      data.provider === 'stripe' &&
      Number.isSafeInteger(data.expires_ms) &&
      data.expires_ms > data.checked_ms &&
      data.expires_ms < 1e13
        ? {
            endsAt: data.expires_ms,
            cancelPending: data.cancel_pending === true,
          }
        : {}),
      sandbox: !config.live,
      sandboxPaid,
    });
  } catch {
    console.error('AITalk billing request failed', action);
    return json({ error: 'unavailable' }, 503);
  }
}
