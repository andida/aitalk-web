import { billingRequest } from '@/features/aitalk/billing/http';

export function POST(request: Request) {
  return billingRequest(request, 'checkout');
}
