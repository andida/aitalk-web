import { eventCustomer, verifyEvent } from '@/features/aitalk/billing/events';
import { billingService } from '@/features/aitalk/billing/service';

export async function POST(request: Request) {
  const sig = request.headers.get('stripe-signature');
  if (!sig || Number(request.headers.get('content-length')) > 1024 * 1024)
    return new Response(null, { status: 400 });
  const service = billingService();
  if (!service) return new Response(null, { status: 503 });
  const { config, stripe } = service;
  const event = await verifyEvent(
    stripe,
    await request.text(),
    sig,
    config.signing,
    config.live
  ).catch(() => null);
  if (!event) return new Response(null, { status: 400 });
  try {
    const customer = await eventCustomer(stripe, event);
    if (customer) await service.reconcile(customer);
    return new Response(null, { status: 200 });
  } catch {
    console.error('AITalk subscription reconciliation failed', event.type);
    return new Response(null, { status: 500 });
  }
}
