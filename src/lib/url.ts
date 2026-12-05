const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Turns a root-relative path into one that respects the site's base path. */
export const href = (path: string) => (/^([a-z]+:|#|\/\/)/i.test(path) ? path : base + (path.startsWith('/') ? path : `/${path}`));
