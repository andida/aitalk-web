import { Link } from '@/core/i18n/navigation';

export function QuotaNotice({ zh }: { zh: boolean }) {
  return (
    <span className="text-sm">
      {zh ? '可用额度已用完。' : 'No credits left. '}
      <Link
        className="inline-flex min-h-11 items-center underline underline-offset-4"
        href="/me#membership"
      >
        {zh ? '查看会员与额度' : 'Check membership'}
      </Link>
    </span>
  );
}
