import { billingRequest } from '@/features/aitalk/billing/http';

export function GET(request: Request) {
  return billingRequest(request, 'status');
}
export function POST(request: Request) {
  return billingRequest(request, 'refresh');
}
