/**
 * The Deep Cut side drawer, opened by the orb in the top bar.
 *
 * Why our own drawer instead of Spicetify's `Panel` API? The Spicetify docs
 * still describe `Spicetify.Panel.registerPanel`, but it is no longer in the
 * Spicetify source (checked in v2.46.7 and v3 rc). This drawer only needs
 * React, so it keeps working whatever Spotify does to its right sidebar.
 *
 * Its position (below the top bar, above the player bar) comes from CSS
 * variables set by extension.tsx, see src/spotify/layout.ts.
 */
import React, { useEffect, useState } from "react";
import { t } from "../i18n";
import type { DrawerStore } from "./drawerState";

interface DrawerProps {
  store: DrawerStore;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Extra buttons next to the close button. */
  headerActions?: React.ReactNode;
}

/** Subscribe a component to the drawer store (works with React 17 and 18). */
function useDrawerOpen(store: DrawerStore): boolean {
  const [open, setOpen] = useState(store.isOpen());
  useEffect(() => store.subscribe(setOpen), [store]);
  return open;
}

export function Drawer({ store, children, footer, headerActions }: DrawerProps) {
  const open = useDrawerOpen(store);

  // Close with the Escape key while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") store.close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, store]);

  return (
    <aside
      className={`dc-drawer${open ? " dc-drawer--open" : ""}`}
      aria-hidden={!open}
      aria-label={t("drawer.title")}
    >
      <header className="dc-drawer__header">
        <h2 className="dc-drawer__title">✨ {t("drawer.title")}</h2>
        <span className="dc-row">
          {headerActions}
          <button
            type="button"
            className="dc-icon-button"
            onClick={store.close}
            aria-label={t("drawer.close")}
            title={t("drawer.close")}
          >
            ✕
          </button>
        </span>
      </header>

      <div className="dc-drawer__body">{children}</div>

      <footer className="dc-drawer__footer">
        {footer}
        <p className="dc-muted dc-small">{t("drawer.privacy")}</p>
      </footer>
    </aside>
  );
}
