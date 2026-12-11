/** Whether `path` is the page at `href` or inside it. */
export const isCurrentPath = (path: string, href: string) => path === href || path.startsWith(href + '/');
