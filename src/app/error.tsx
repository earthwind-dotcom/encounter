'use client';

import { ErrorPanel } from '@/components/app-states/app-states';

/** A page that throws: the branded error screen inside the normal header and footer. */
export default function Error({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ErrorPanel error={error} retry={unstable_retry} />;
}
