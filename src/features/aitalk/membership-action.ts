'use server';

import { getUsage, requireUser } from './data';
import { describeMembership } from './lib/membership';
import { appleProducts } from './lib/plans';
import { createAitalkServerClient } from './supabase/server';

// Keep the session's RLS policies. Only read the fields shown in the panel.
// Never forward receipts, transaction IDs or raw order rows to the browser.
export async function refreshMembership(expectedOwner: string) {
  const client = await createAitalkServerClient();
  const user = await requireUser(client);
  if (user.id !== expectedOwner) throw new Error('Account changed');
  const [usage, orders] = await Promise.all([
    getUsage(client).catch(() => null),
    client
      .from('order')
      .select('user_id,product_id,status,expires_date_ms')
      .eq('user_id', user.id)
      .in('product_id', Object.keys(appleProducts))
      .limit(25)
      .abortSignal(AbortSignal.timeout(3500))
      .then(
        ({ data, error }) => (error ? null : data),
        () => null
      ),
  ]);
  return describeMembership(usage, orders, user.id, Date.now());
}
