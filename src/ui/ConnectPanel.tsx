/**
 * First screen when no AI is connected.
 *  - Default: Gemini with a free Google AI Studio key (no credit card).
 *  - Hidden under "Advanced": Claude with a paid Anthropic API key.
 */
import React, { useState } from "react";
import { type Connection, saveConnection } from "../auth/connection";
import { t } from "../i18n";
import { AnthropicProvider } from "../providers/anthropic";
import { listGeminiModels, pickDefaultModel } from "../providers/gemini";
import { CLAUDE_MODELS, DEFAULT_CLAUDE_MODEL } from "../providers/models";
import { ProviderError } from "../providers/types";
import { storage } from "../spotify/spicetify";
import { describeError } from "./errors";

const AI_STUDIO_URL = "https://aistudio.google.com/apikey";
const CLAUDE_CONSOLE_URL = "https://platform.claude.com/settings/keys";

interface ConnectPanelProps {
  onConnected: (connection: Connection) => void;
}

export function ConnectPanel({ onConnected }: ConnectPanelProps) {
  const connect = (connection: Connection) => {
    saveConnection(storage, connection);
    onConnected(connection);
  };

  return (
    <div className="dc-connect">
      <h3 className="dc-connect__title">{t("connect.title")}</h3>
      <GeminiCard onConnect={connect} />
      <details className="dc-advanced">
        <summary>{t("connect.advanced")}</summary>
        <ClaudeCard onConnect={connect} />
      </details>
      <p className="dc-muted dc-small">{t("connect.more")}</p>
    </div>
  );
}

/** Shared "paste your key" field with a show/hide toggle. */
function KeyField(props: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <>
      <label className="dc-step" htmlFor={props.id}>
        {props.label}
      </label>
      <div className="dc-row">
        <input
          id={props.id}
          className="dc-input"
          type={show ? "text" : "password"}
          autoComplete="off"
          spellCheck={false}
          placeholder={props.placeholder}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
        <button type="button" className="dc-button dc-button--ghost" onClick={() => setShow(!show)}>
          {show ? t("connect.hideKey") : t("connect.showKey")}
        </button>
      </div>
    </>
  );
}

/** Runs an async "test the key" action with loading and error states. */
function useKeyCheck() {
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setTesting(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setTesting(false);
    }
  };
  return { testing, error, run };
}

function GeminiCard({ onConnect }: { onConnect: (c: Connection) => void }) {
  const [apiKey, setApiKey] = useState("");
  const { testing, error, run } = useKeyCheck();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const key = apiKey.trim();
    if (!key || testing) return;
    void run(async () => {
      // Listing the models is free and proves the key works.
      const models = await listGeminiModels(key);
      const model = pickDefaultModel(models);
      if (!model) throw new ProviderError("not_found", t("connect.gemini.noModel"));
      onConnect({ provider: "gemini", apiKey: key, model: model.id, modelLabel: model.label });
    });
  };

  return (
    <form className="dc-card" onSubmit={submit}>
      <p className="dc-card__title">{t("connect.gemini.title")}</p>
      <p className="dc-muted dc-small">{t("connect.gemini.subtitle")}</p>

      <p className="dc-step">{t("connect.gemini.step1")}</p>
      <a className="dc-link" href={AI_STUDIO_URL} target="_blank" rel="noreferrer noopener">
        {t("connect.gemini.step1.link")} ↗
      </a>

      <KeyField
        id="dc-gemini-key"
        label={t("connect.gemini.step2")}
        placeholder={t("connect.gemini.keyPlaceholder")}
        value={apiKey}
        onChange={setApiKey}
      />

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
        {testing ? t("connect.testing") : t("connect.gemini.submit")}
      </button>

      <p className="dc-muted dc-small dc-note">{t("connect.gemini.free")}</p>
    </form>
  );
}

function ClaudeCard({ onConnect }: { onConnect: (c: Connection) => void }) {
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(DEFAULT_CLAUDE_MODEL);
  const { testing, error, run } = useKeyCheck();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const key = apiKey.trim();
    if (!key || testing) return;
    void run(async () => {
      // A free call that proves the key works before we save anything.
      await new AnthropicProvider({ apiKey: key, model }).verify();
      const label = CLAUDE_MODELS.find((m) => m.id === model)?.label ?? model;
      onConnect({ provider: "anthropic", model, modelLabel: label, apiKey: key });
    });
  };

  return (
    <form className="dc-card" onSubmit={submit}>
      <p className="dc-card__title">{t("connect.claude.title")}</p>
      <p className="dc-muted dc-small">{t("connect.claude.subtitle")}</p>

      <p className="dc-step">{t("connect.step1")}</p>
      <a className="dc-link" href={CLAUDE_CONSOLE_URL} target="_blank" rel="noreferrer noopener">
        {t("connect.step1.link")} ↗
      </a>

      <KeyField
        id="dc-api-key"
        label={t("connect.step2")}
        placeholder={t("connect.keyPlaceholder")}
        value={apiKey}
        onChange={setApiKey}
      />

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
    </form>
  );
}
