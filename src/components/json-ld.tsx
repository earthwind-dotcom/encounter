import { serializeLd, type JsonLd as Data } from '@/lib/seo';

/** One structured-data block for the page (F197). Build the data with the helpers in src/lib/seo.ts. */
export function JsonLd({ data }: { data: Data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeLd(data) }} />;
}
