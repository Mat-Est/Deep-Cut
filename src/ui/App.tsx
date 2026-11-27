/**
 * Top-level component: connect panel until an AI is connected, then the chat.
 * The footer shows the main AI and its optional free backup, lets the user
 * change models, add/remove the backup, swap them, start a new conversation
 * or disconnect everything.
 */
import React, { useEffect, useState } from "react";
import {
  type Connection,
  PROVIDER_NAMES,
  clearConnections,
  loadConnections,
  maskKey,
  saveConnections,
} from "../auth/connection";
import { t } from "../i18n";
import { storage } from "../spotify/spicetify";
import { Chat } from "./Chat";
import { ConnectPanel } from "./ConnectPanel";
import { Drawer } from "./Drawer";
import type { DrawerStore } from "./drawerState";
import { ModelPicker } from "./ModelPicker";
import { CustomizePanel } from "./CustomizePanel";
import { StatsPanel } from "./StatsPanel";

export function App({ store }: { store: DrawerStore }) {
  const [connections, setConnections] = useState<Connection[]>(() => loadConnections(storage));
  const [addingBackup, setAddingBackup] = useState(false);
  /** Side screens opened from the header buttons. */
  const [screen, setScreen] = useState<"chat" | "stats" | "look">("chat");
  const toggle = (s: "stats" | "look") => setScreen((current) => (current === s ? "chat" : s));
  const [resetSignal, setResetSignal] = useState(0);
  const [confirming, setConfirming] = useState(false);

  // The disconnect button asks for a second click; the request expires after 4 s.
  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  const update = (next: Connection[]) => {
    saveConnections(storage, next);
    setConnections(next);
  };

  const disconnect = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    clearConnections(storage);
    setConnections([]);
    setConfirming(false);
    setAddingBackup(false);
  };

  const [main, backup] = connections;

  const footer = main && !addingBackup && (
    <div className="dc-settings dc-small">
      <div className="dc-row">
        <span className="dc-muted">{t("settings.main")}</span>
        <span>{PROVIDER_NAMES[main.provider]}</span>
        <ModelPicker connection={main} onChange={(c) => update([c, ...connections.slice(1)])} />
        <span className="dc-muted">{maskKey(main.apiKey)}</span>
      </div>
      {backup ? (
        <div className="dc-row">
          <span className="dc-muted">{t("settings.backup")}</span>
          <span>{PROVIDER_NAMES[backup.provider]}</span>
          <ModelPicker connection={backup} onChange={(c) => update([main, c])} />
          <button
            type="button"
            className="dc-link-button"
            title={t("settings.swapHint")}
            onClick={() => update([backup, main])}
          >
            ⇅ {t("settings.swap")}
          </button>
          <button type="button" className="dc-link-button" onClick={() => update([main])}>
            {t("settings.removeBackup")}
          </button>
        </div>
      ) : (
        <button type="button" className="dc-link-button" onClick={() => setAddingBackup(true)}>
          ⚡ {t("settings.addBackup")}
        </button>
      )}
      <div className="dc-row">
        <button
          type="button"
          className="dc-button dc-button--ghost dc-small"
          onClick={() => setResetSignal((n) => n + 1)}
        >
          {t("chat.clear")}
        </button>
        <button
          type="button"
          className={`dc-button dc-button--ghost dc-small${confirming ? " dc-button--danger" : ""}`}
          onClick={disconnect}
        >
          {confirming ? t("settings.disconnectConfirm") : t("settings.disconnect")}
        </button>
      </div>
    </div>
  );

  let body: React.ReactNode;
  if (screen === "stats") {
    body = <StatsPanel onBack={() => setScreen("chat")} />;
  } else if (screen === "look") {
    body = <CustomizePanel onBack={() => setScreen("chat")} />;
  } else if (!main) {
    body = <ConnectPanel onConnected={(c) => update([c])} />;
  } else if (addingBackup) {
    body = (
      <ConnectPanel
        backupMode
        exclude={connections.map((c) => c.provider)}
        onConnected={(c) => {
          update([...connections, c]);
          setAddingBackup(false);
        }}
        onCancel={() => setAddingBackup(false)}
      />
    );
  } else {
    body = <Chat key={resetSignal} connections={connections} />;
  }

  return (
    <Drawer
      store={store}
      footer={screen === "chat" ? footer : null}
      headerActions={
        <>
          <button
            type="button"
            className="dc-icon-button"
            title={t("look.open")}
            aria-label={t("look.open")}
            onClick={() => toggle("look")}
          >
            🎨
          </button>
          <button
            type="button"
            className="dc-icon-button"
            title={t("stats.open")}
            aria-label={t("stats.open")}
            onClick={() => toggle("stats")}
          >
            📊
          </button>
        </>
      }
    >
      {body}
    </Drawer>
  );
}
