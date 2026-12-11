import 'server-only';
import { gateFor } from './access';
import { getCurrentUser } from './session';

/** True when the viewer is signed out and the path needs an account: the teaser, not the page. */
export async function isGatedView(path: string): Promise<boolean> {
  if (!gateFor(path)) return false;
  return !(await getCurrentUser());
}
