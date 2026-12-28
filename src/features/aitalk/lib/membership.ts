import { appleProducts } from './plans';

// Presentation only. Never use this label to authorize paid features.
export function membershipLabel(
  usage: { vip_status?: unknown; vipStatus?: unknown } | null | undefined,
  locale: string
): string {
  const status = usage?.vip_status ?? usage?.vipStatus;
  const zh = locale === 'zh';
  if (status === 'active') return zh ? '会员有效' : 'Active';
  if (status === 'free') return zh ? '免费版' : 'Free';
  if (status === 'expired') return zh ? '已过期' : 'Expired';
  return zh ? '暂时无法确认，请稍后刷新' : 'Unable to confirm — refresh later';
}

export function membershipSnapshot(
  rows:
    | readonly {
        user_id?: unknown;
        vip_status?: unknown;
        vipStatus?: unknown;
        balance?: unknown;
      }[]
    | null,
  userId: string
) {
  const row =
    rows?.length === 1 && userId && rows[0]?.user_id === userId
      ? rows[0]
      : null;
  const status = row?.vip_status ?? row?.vipStatus;
  const balance = row?.balance;
  return {
    vip_status:
      status === 'active' || status === 'expired' || status === 'free'
        ? status
        : null,
    balance:
      typeof balance === 'number' &&
      Number.isSafeInteger(balance) &&
      balance >= 0
        ? balance
        : null,
  };
}

export function isQuotaExceeded(value: unknown): boolean {
  if (typeof value === 'string') return /^free count is 0$/i.test(value.trim());
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  if (data.code === '100001' || data.code === 100001) return true;
  const choice = Array.isArray(data.choices)
    ? data.choices[0]?.message?.content
    : null;
  return [
    data.error,
    data.message,
    data.assistant_message,
    data.reply,
    data.text,
    data.content,
    choice,
  ].some(isQuotaExceeded);
}

// A non-2xx Functions response can carry the same quota payload as a 200.
export async function quotaResponse(response: Response | undefined) {
  if (!response) return false;
  if (response.status === 402) return true;
  const body = await response.text().catch(() => '');
  try {
    return isQuotaExceeded(JSON.parse(body));
  } catch {
    return isQuotaExceeded(body);
  }
}

type OrderSummary = {
  user_id?: unknown;
  product_id?: unknown;
  expires_date_ms?: unknown;
  status?: unknown;
};

export function appleHistory(
  rows: readonly OrderSummary[] | null,
  owner: string,
  now: number
) {
  if (!owner || !rows || rows.length > 24) return null;
  let latest: { months: number; endsAt: number; current: boolean } | null =
    null;
  for (const row of rows) {
    if (row?.user_id !== owner) return null;
    const key = row.product_id;
    if (typeof key !== 'string' || !Object.hasOwn(appleProducts, key)) continue;
    const raw = row.expires_date_ms;
    const endsAt =
      typeof raw === 'string' && /^\d{13}$/.test(raw) ? Number(raw) : raw;
    if (
      typeof endsAt !== 'number' ||
      !Number.isSafeInteger(endsAt) ||
      endsAt < 1e12 ||
      endsAt >= 1e13
    )
      continue;
    if (row.status !== 'active' && row.status !== 'expired') continue;
    const current = row.status === 'active' && endsAt > now;
    // A refunded order can have a later expiry than a current subscription.
    if (
      !latest ||
      (current && !latest.current) ||
      (current === latest.current && endsAt > latest.endsAt)
    ) {
      latest = {
        months: appleProducts[key as keyof typeof appleProducts],
        endsAt,
        current,
      };
    }
  }
  return latest;
}

export function describeMembership(
  rows: Parameters<typeof membershipSnapshot>[0],
  orders: readonly OrderSummary[] | null,
  owner: string,
  checkedAt: number
) {
  const snapshot = membershipSnapshot(rows, owner);
  const apple = appleHistory(orders, owner, checkedAt);
  const recorded = snapshot.vip_status;
  const validUsage = recorded !== null || snapshot.balance !== null;
  const inconsistent = Boolean(
    apple && validUsage && apple.current !== (recorded === 'active')
  );
  return {
    ...snapshot,
    apple,
    checkedAt,
    inconsistent,
    available: validUsage,
  };
}

export type Membership = ReturnType<typeof describeMembership> & {
  webCustomer?: boolean;
  web?: { months: number; endsAt: number; cancelPending: boolean } | null;
};

// The RPC uses the server clock. A historical plan can be shown alongside
// the free tier, but never promotes the user or overrides the actual status.
export function readMembership(raw: unknown, owner: string): Membership {
  if (!raw || typeof raw !== 'object' || !owner) throw Error('Missing account');
  const {
    status,
    owner: subject,
    checked_ms: checkedAt,
    expires_ms: endsAt,
    balance,
    product,
    provider,
    web_customer,
    cancel_pending,
  } = raw as Record<string, unknown>;
  if (
    subject !== owner ||
    typeof checkedAt !== 'number' ||
    !Number.isSafeInteger(checkedAt) ||
    checkedAt < 1e12 ||
    (status !== 'active' && status !== 'free' && status !== 'unknown')
  )
    throw Error('Invalid membership');
  const plan =
    typeof product === 'string' &&
    Object.hasOwn(appleProducts, product) &&
    typeof endsAt === 'number' &&
    Number.isSafeInteger(endsAt) &&
    endsAt >= 1e12 &&
    endsAt < 1e13
      ? {
          months: appleProducts[product as keyof typeof appleProducts],
          endsAt,
          current: status === 'active',
        }
      : null;
  if (status === 'active' && (!plan || plan.endsAt <= checkedAt))
    throw Error('Missing current plan');
  return {
    vip_status: status === 'unknown' ? null : status,
    balance:
      typeof balance === 'number' &&
      Number.isSafeInteger(balance) &&
      balance >= 0
        ? balance
        : null,
    apple: provider === 'stripe' ? null : plan,
    webCustomer: web_customer === true,
    web:
      provider === 'stripe' && plan && status === 'active'
        ? {
            months: plan.months,
            endsAt: plan.endsAt,
            cancelPending: cancel_pending === true,
          }
        : null,
    checkedAt,
    available: true,
    inconsistent: status === 'unknown',
  };
}
