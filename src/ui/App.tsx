/**
 * Top-level component: shows the connect panel until an AI is connected,
 * then the chat. Also owns "New conversation" and "Disconnect my AI".
 */
import React, { useEffect, useState } from "react";
import {
  type Connection,
  clearConnection,
  loadConnection,
  maskKey,
  saveConnection,
} from "../auth/connection";
import { t } from "../i18n";
import { storage } from "../spotify/spicetify";
import { Chat } from "./Chat";
import { ConnectPanel } from "./ConnectPanel";
import { Drawer } from "./Drawer";
import { ModelPicker } from "./ModelPicker";
import type { DrawerStore } from "./drawerState";

export function App({ store }: { store: DrawerStore }) {
  const [connection, setConnection] = useState<Connection | null>(() => loadConnection(storage));
  const [resetSignal, setResetSignal] = useState(0);
  const [confirming, setConfirming] = useState(false);

  // The disconnect button asks for a second click; the request expires after 4 s.
  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  const disconnect = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    clearConnection(storage);
    setConnection(null);
    setConfirming(false);
  };

  // Switching model keeps the conversation: Chat just gets a new provider.
  const changeModel = (next: Connection) => {
    saveConnection(storage, next);
    setConnection(next);
  };

  const footer = connection && (
    <div className="dc-settings">
      <div className="dc-row dc-small">
        <ModelPicker connection={connection} onChange={changeModel} />
        <span className="dc-muted">· {maskKey(connection.apiKey)}</span>
      </div>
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

  return (
    <Drawer store={store} footer={footer}>
      {connection ? (
        <Chat key={resetSignal} connection={connection} />
      ) : (
        <ConnectPanel onConnected={setConnection} />
      )}
    </Drawer>
  );
}
