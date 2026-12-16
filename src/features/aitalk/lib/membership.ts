// Presentation only. Never use this label to authorize paid features.
export function membershipLabel(
  usage: { vip_status?: unknown; vipStatus?: unknown } | null | undefined,
  locale: string
): string {
  const status = usage?.vip_status ?? usage?.vipStatus;
  const zh = locale === 'zh';
  if (status === 'active') return zh ? '会员有效' : 'Active';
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
      status === 'active' || status === 'expired' ? String(status) : null,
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
