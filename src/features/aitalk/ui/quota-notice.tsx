import { MembershipButton } from './membership-card';

export function QuotaNotice({
  zh,
  onResolved,
}: {
  zh: boolean;
  onResolved: () => void;
}) {
  return (
    <span className="text-sm">
      {zh ? '可用额度已用完。' : 'No credits left. '}
      <MembershipButton onResolved={onResolved} />
    </span>
  );
}
