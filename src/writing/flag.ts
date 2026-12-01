// Set by the `writing` integration in astro.config.ts. Undefined outside an Astro build
// (e.g. in Vitest), where the section counts as off.
declare const __BLOG_ENABLED__: boolean | undefined;

/** Whether the /writing section is built. Use it to leave out links into the section. */
export const blogEnabled: boolean =
	typeof __BLOG_ENABLED__ !== 'undefined' && __BLOG_ENABLED__ === true;
