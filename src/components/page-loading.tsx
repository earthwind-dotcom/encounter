import { LoadingLabel } from '@/components/app-states/app-states';

/**
 * The loading state for member pages (account, notebook, word study): shown
 * the moment a tap starts loading a page that reads the database: a thin dawn bar under the
 * header and the shape of a page, so nothing feels dead on a slow connection. The bar holds still
 * under reduced motion.
 */
// Not on /facilitate/groups: in a production build (Next 16.2) a server action that revalidates a page
// under a loading boundary never finished on the client, so every leader's button stayed busy and the
// page never showed the change. /account has the same boundary and the same symptom (join by code).
export function PageLoading() {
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

// Public content pages have no loading.tsx on purpose: a loading boundary streams the response,
// so <main> would hold this skeleton instead of the page's <h1> for crawlers and reader modes, and
// notFound() could no longer send a real 404 status.
