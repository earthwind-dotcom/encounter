import { LoadingLabel } from '@/components/app-states/app-states';

/**
 * Shown the moment a tap starts loading a page that reads the database: a thin dawn bar under the
 * header and the shape of a page, so nothing feels dead on a slow connection. The bar holds still
 * under reduced motion.
 */
export default function Loading() {
  return (
    <div className="shell pb-16 pt-12" role="status" aria-live="polite" aria-busy="true">
      <LoadingLabel />
      <div aria-hidden="true" className="page-loading-bar" />
      <div aria-hidden="true" className="space-y-4">
        <div className="skeleton h-3 w-32 rounded-full" />
        <div className="skeleton h-10 w-[min(32rem,90%)] rounded-control" />
        <div className="skeleton h-4 w-[min(40rem,95%)] rounded-full" />
        <div className="skeleton h-4 w-[min(30rem,80%)] rounded-full" />
      </div>
      <div aria-hidden="true" className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="paper h-64 !rounded-surface" />
        <div className="paper h-40 !rounded-surface" />
      </div>
    </div>
  );
}
