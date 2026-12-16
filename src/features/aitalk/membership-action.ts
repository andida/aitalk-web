'use server';

import { getUsage, requireUser } from './data';
import { membershipSnapshot } from './lib/membership';
import { createAitalkServerClient } from './supabase/server';

export async function refreshMembership() {
  const client = await createAitalkServerClient();
  const user = await requireUser(client);
  return membershipSnapshot(await getUsage(client), user.id);
}
