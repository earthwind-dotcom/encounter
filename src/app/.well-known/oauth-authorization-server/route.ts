import { authorizationServerMetadata } from '@/lib/connector/oauth';
import { json, preflight, publicOrigin } from '@/lib/connector/http';

export const dynamic = 'force-dynamic';
export function GET(request: Request) {
  return json(authorizationServerMetadata(publicOrigin(request.headers)));
}
export const OPTIONS = preflight;
