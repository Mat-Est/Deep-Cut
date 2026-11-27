/**
 * Entry point of the Deep Cut extension.
 *
 * Spicetify runs this file once when Spotify starts (the build script wraps it
 * in a loop that waits until Spicetify is ready). It:
 *   1. picks the interface language,
 *   2. injects our CSS,
 *   3. mounts the React app (drawer) in a <div> at the end of <body>,
 *   4. adds the orb button to the top bar, which opens/closes the drawer,
 *   5. keeps the drawer positioned between the top bar and the player bar.
 */
import React from "react";
import { setLanguage, t, toLanguage } from "./i18n";
import { startJournal } from "./journal";
import { addTopbarButton, storage } from "./spotify/spicetify";
import { readDrawerInsets } from "./spotify/layout";
import { createReactRoot } from "./spotify/react";
import { App } from "./ui/App";
import { drawer } from "./ui/drawerState";
import orbIcon from "./ui/orb.svg";
import styles from "./ui/styles.css";

const ROOT_ID = "deep-cut-root";
const LANGUAGE_KEY = "deep-cut:language";

function injectStyles(css: string): void {
  const style = document.createElement("style");
  style.id = "deep-cut-styles";
  style.textContent = css;
  document.head.append(style);
}

function main(): void {
  // Guard against double loading (e.g. the file installed twice).
  if (document.getElementById(ROOT_ID)) return;

  // French by default; a stored choice (settings, later milestone) wins.
  setLanguage(toLanguage(storage.get(LANGUAGE_KEY)));

  injectStyles(styles);

  // Record listening from now on (local journal, see src/journal/).
  try {
    startJournal();
  } catch (error) {
    console.error("[Deep Cut] Journal failed to start:", error);
  }

  const container = document.createElement("div");
  container.id = ROOT_ID;
  document.body.append(container);
  createReactRoot(container).render(<App store={drawer} />);

  const orb = addTopbarButton(t("orb.tooltip"), orbIcon, drawer.toggle);
  orb.element.classList.add("dc-orb");

  // Keep the drawer between the top bar and the player bar, so its close
  // button never sits on top of the window's own buttons.
  const placeDrawer = () => {
    const { top, bottom } = readDrawerInsets(orb.element);
    container.style.setProperty("--dc-top", `${top}px`);
    container.style.setProperty("--dc-bottom", `${bottom}px`);
  };
  placeDrawer();
  window.addEventListener("resize", () => {
    if (drawer.isOpen()) placeDrawer();
  });

  drawer.subscribe((isOpen) => {
    if (isOpen) placeDrawer();
    orb.element.classList.toggle("dc-orb--active", isOpen);
  });
}

try {
  main();
} catch (error) {
  console.error("[Deep Cut] Failed to start:", error);
}
