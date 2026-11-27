// esbuild imports these files as plain strings (see `loader` in scripts/build.mjs).
declare module "*.css" {
  const content: string;
  export default content;
}
declare module "*.svg" {
  const content: string;
  export default content;
}

/** Injected at build time from package.json (see `define` in scripts/build.mjs). */
declare const __DEEP_CUT_VERSION__: string;
