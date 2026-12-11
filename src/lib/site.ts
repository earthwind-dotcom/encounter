/** The public origin of the site, with no trailing slash. Pure, so metadata, email and tests share it. */
export const siteUrl = () =>
  (process.env.SITE_URL ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : 'http://localhost:3000')).replace(/\/$/, '');
