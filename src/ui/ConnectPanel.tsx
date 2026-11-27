/**
 * First screen when no AI is connected: guides the user step by step to
 * connect Claude with their own Anthropic API key.
 */
import React, { useState } from "react";
import { type Connection, saveConnection } from "../auth/connection";
import { t } from "../i18n";
import { AnthropicProvider } from "../providers/anthropic";
import { CLAUDE_MODELS, DEFAULT_CLAUDE_MODEL } from "../providers/models";
import { storage } from "../spotify/spicetify";
import { describeError } from "./errors";

const CONSOLE_URL = "https://platform.claude.com/settings/keys";

interface ConnectPanelProps {
  onConnected: (connection: Connection) => void;
}

export function ConnectPanel({ onConnected }: ConnectPanelProps) {
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(DEFAULT_CLAUDE_MODEL);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const key = apiKey.trim();
    if (!key || testing) return;
    setTesting(true);
    setError(null);
    try {
      // A free call that proves the key works before we save anything.
      await new AnthropicProvider({ apiKey: key, model }).verify();
      const connection: Connection = { provider: "anthropic", model, apiKey: key };
      saveConnection(storage, connection);
      onConnected(connection);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setTesting(false);
    }
  };

  return (
    <form className="dc-connect" onSubmit={submit}>
      <h3 className="dc-connect__title">{t("connect.title")}</h3>

      <section className="dc-card">
        <p className="dc-card__title">{t("connect.claude.title")}</p>
        <p className="dc-muted dc-small">{t("connect.claude.subtitle")}</p>

        <p className="dc-step">{t("connect.step1")}</p>
        <a className="dc-link" href={CONSOLE_URL} target="_blank" rel="noreferrer noopener">
          {t("connect.step1.link")} ↗
        </a>

        <label className="dc-step" htmlFor="dc-api-key">
          {t("connect.step2")}
        </label>
        <div className="dc-row">
          <input
            id="dc-api-key"
            className="dc-input"
            type={showKey ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            placeholder={t("connect.keyPlaceholder")}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <button
            type="button"
            className="dc-button dc-button--ghost"
            onClick={() => setShowKey(!showKey)}
          >
            {showKey ? t("connect.hideKey") : t("connect.showKey")}
          </button>
        </div>

        <p className="dc-step">{t("connect.model")}</p>
        <div className="dc-models" role="radiogroup">
          {CLAUDE_MODELS.map((option) => (
            <label
              key={option.id}
              className={`dc-model${model === option.id ? " dc-model--active" : ""}`}
            >
              <input
                type="radio"
                name="dc-model"
                value={option.id}
                checked={model === option.id}
                onChange={() => setModel(option.id)}
              />
              <span>
                <span className="dc-model__name">{option.label}</span>
                <span className="dc-muted dc-small"> · {t(option.hintKey)}</span>
              </span>
            </label>
          ))}
        </div>

        {error && (
          <p className="dc-error" role="alert">
            ❌ {error}
          </p>
        )}

        <button
          type="submit"
          className="dc-button dc-button--primary"
          disabled={!apiKey.trim() || testing}
        >
          {testing ? t("connect.testing") : t("connect.submit")}
        </button>

        <p className="dc-muted dc-small dc-note">{t("connect.billing")}</p>
      </section>

      <p className="dc-muted dc-small">{t("connect.more")}</p>
    </form>
  );
}
