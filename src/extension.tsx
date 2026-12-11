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
import { exposeDiagnostics } from "./diagnostics";
import { startJournal } from "./journal";
import { appearanceStore, loadAppearance } from "./settings/appearance";
import { onPlayerChange, getPlayerSnapshot } from "./spotify/nowPlaying";
import { iconSvg } from "./ui/orbIcons";
import { addContextMenuItem, describeUri } from "./spotify/metadata";
import { chatRequests } from "./ui/chatRequests";
import { addTopbarButton, notify, storage } from "./spotify/spicetify";
import { readDrawerInsets } from "./spotify/layout";
import { createReactRoot } from "./spotify/react";
import { App } from "./ui/App";
import { drawer } from "./ui/drawerState";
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
  exposeDiagnostics(); // DevTools console: DeepCut.diagnose()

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

  appearanceStore.set(loadAppearance(storage));
  const orb = addTopbarButton(t("orb.tooltip"), iconSvg(appearanceStore.get().icon), drawer.toggle);
  orb.element.classList.add("dc-orb");

  // Personalization (🎨 panel): icon, color, animation — applied live.
  const applyAppearance = () => {
    const look = appearanceStore.get();
    orb.setIcon(iconSvg(look.icon));
    if (look.color) orb.element.style.setProperty("--dc-orb-color", look.color);
    else orb.element.style.removeProperty("--dc-orb-color");
    orb.element.classList.toggle("dc-orb--pulse", look.animation === "pulse");
    orb.element.classList.toggle("dc-orb--music", look.animation === "music");
  };
  applyAppearance();
  appearanceStore.subscribe(applyAppearance);

  // Right-click on a track or artist → "Deep Cut: more like this".
  addContextMenuItem(t("menu.moreLikeThis"), (uri) => {
    drawer.open();
    void describeUri(uri).then((item) => {
      if (!item) return notify(t("menu.unknown"), true);
      chatRequests.push(
        item.type === "track"
          ? t("menu.prompt.track", { title: item.title, artist: item.artist })
          : t("menu.prompt.artist", { artist: item.artist }),
      );
    });
  });

  // "Reacts to music" mode: animate only while something is playing.
  const followPlayback = () =>
    orb.element.classList.toggle("dc-orb--playing", getPlayerSnapshot().playing);
  onPlayerChange(followPlayback);
  followPlayback();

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
