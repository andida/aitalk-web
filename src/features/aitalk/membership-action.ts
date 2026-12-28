'use server';

import { requireUser } from './data';
import { readMembership } from './lib/membership';
import { createAitalkServerClient } from './supabase/server';

// Same account-scoped projection as the iOS app. No mutation, raw orders,
// receipts or client-side expiry calculation on the normal read path.
export async function refreshMembership(expectedOwner: string) {
  const client = await createAitalkServerClient();
  const user = await requireUser(client);
  if (user.id !== expectedOwner) throw new Error('Account changed');
  const { data, error } = await client
    .rpc('my_aitalk_membership')
    .abortSignal(AbortSignal.timeout(4000));
  if (error) throw new Error('Membership unavailable');
  return readMembership(data, user.id);
}
