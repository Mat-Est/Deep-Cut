#!/usr/bin/env node
/**
 * Build script for the Deep Cut Spicetify extension.
 *
 * Why not spicetify-creator? It is still the tool the Spicetify docs point to,
 * but its last release dates from 2023 and it ships esbuild 0.14 (2022). This
 * ~100-line script does the same job with a current esbuild and nothing hidden:
 *
 *  1. Bundle src/extension.tsx (and everything it imports) into ONE file,
 *     dist/deep-cut.js. A Marketplace extension must be a single .js file.
 *  2. Replace `import React from "react"` with the React instance that Spotify
 *     already ships (exposed as `Spicetify.React`), so we don't bundle a second copy.
 *  3. Import .css files as plain text; the extension injects them in a <style> tag.
 *  4. Wrap the bundle in a small "wait until Spicetify is ready" loop, because
 *     extensions can start running before Spotify has finished loading.
 *
 * Usage:
 *   node scripts/build.mjs             -> dist/deep-cut.js (readable)
 *   node scripts/build.mjs --minify    -> minified build (used for releases)
 *   node scripts/build.mjs --install   -> also copy into Spicetify's Extensions folder
 *   node scripts/build.mjs --watch     -> rebuild on every change (combine with --install)
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import * as esbuild from "esbuild";

const args = new Set(process.argv.slice(2));
const watch = args.has("--watch");
const minify = args.has("--minify");
const install = args.has("--install");

const OUT_FILE = "dist/deep-cut.js";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));

/**
 * Map bare imports to globals provided by Spicetify at runtime.
 * `import React from "react"` becomes `module.exports = Spicetify.React`.
 */
const spicetifyGlobals = {
  react: "Spicetify.React",
  "react-dom": "Spicetify.ReactDOM",
};

/** @type {esbuild.Plugin} */
const spicetifyGlobalsPlugin = {
  name: "spicetify-globals",
  setup(build) {
    const filter = new RegExp(`^(${Object.keys(spicetifyGlobals).join("|")})$`);
    build.onResolve({ filter }, (resolveArgs) => ({
      path: resolveArgs.path,
      namespace: "spicetify-global",
    }));
    build.onLoad({ filter: /.*/, namespace: "spicetify-global" }, (loadArgs) => ({
      contents: `module.exports = ${spicetifyGlobals[loadArgs.path]};`,
      loader: "js",
    }));
  },
};

/**
 * Code placed around the bundle. It waits (max ~60 s) for the pieces of
 * Spicetify we need before running anything.
 */
const banner = `/* Deep Cut - https://github.com/Mat-Est/Deep-Cut - MIT License */
(async function deepCutBootstrap() {
  const ready = () => {
    const s = window.Spicetify;
    return Boolean(s && s.React && s.ReactDOM && s.Topbar && s.Platform && s.LocalStorage);
  };
  for (let i = 0; i < 600 && !ready(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!ready()) {
    console.warn("[Deep Cut] Spicetify did not load in time; extension not started.");
    return;
  }`;
const footer = `})();`;

/**
 * Find Spicetify's Extensions folder: ask the CLI where its config file is
 * (`spicetify -c`), otherwise fall back to the default install locations.
 */
function findSpicetifyExtensionsDir() {
  try {
    const configPath = execFileSync("spicetify", ["-c"], { encoding: "utf8" }).trim();
    if (configPath) return join(dirname(configPath), "Extensions");
  } catch {
    // CLI not on PATH (or a shell shim we can't call directly): try defaults.
  }
  const defaultDir =
    process.platform === "win32"
      ? join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "spicetify")
      : join(homedir(), ".config", "spicetify");
  return existsSync(defaultDir) ? join(defaultDir, "Extensions") : null;
}

/** Copy the built file into Spicetify's Extensions folder (local testing only). */
function installLocally() {
  const dir = findSpicetifyExtensionsDir();
  if (!dir) {
    console.error(
      "[install] Spicetify folder not found. Is Spicetify installed? (try `spicetify -c`)",
    );
    return;
  }
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const target = join(dir, "deep-cut.js");
  copyFileSync(OUT_FILE, target);
  console.log(`[install] Copied to ${target}`);
}

/** @type {esbuild.Plugin} */
const afterBuildPlugin = {
  name: "after-build",
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length > 0) return;
      console.log(`[build] ${OUT_FILE} ready${minify ? " (minified)" : ""}`);
      if (install) installLocally();
    });
  },
};

/** @type {esbuild.BuildOptions} */
const options = {
  entryPoints: ["src/extension.tsx"],
  outfile: OUT_FILE,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome120",
  minify,
  sourcemap: watch ? "inline" : false,
  legalComments: "inline",
  jsx: "transform",
  define: { __DEEP_CUT_VERSION__: JSON.stringify(version) },
  loader: { ".css": "text", ".svg": "text" },
  banner: { js: banner },
  footer: { js: footer },
  plugins: [spicetifyGlobalsPlugin, afterBuildPlugin],
  logLevel: "warning",
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log("[watch] Watching src/ for changes... (Ctrl+C to stop)");
} else {
  await esbuild.build(options);
}
