/**
 * Connect an AI. Free options first:
 *  - Gemini (Google AI Studio key): the best music knowledge.
 *  - Groq (free key): extremely fast; great as a backup when Gemini is busy.
 * Under "Advanced": Claude with a paid Anthropic API key.
 *
 * Used for the first connection and to add a backup (`exclude` hides the
 * providers already connected). Saving is done by the parent (App).
 */
import React, { useState } from "react";
import type { Connection, ProviderId } from "../auth/connection";
import { t } from "../i18n";
import { AnthropicProvider } from "../providers/anthropic";
import { listGeminiModels, pickDefaultModel } from "../providers/gemini";
import { CLAUDE_MODELS, DEFAULT_CLAUDE_MODEL } from "../providers/models";
import { GROQ, listOpenAIModels } from "../providers/openaiCompatible";
import { ProviderError } from "../providers/types";
import { describeError } from "./errors";

const AI_STUDIO_URL = "https://aistudio.google.com/apikey";
const GROQ_KEYS_URL = "https://console.groq.com/keys";
const CLAUDE_CONSOLE_URL = "https://platform.claude.com/settings/keys";

interface ConnectPanelProps {
  onConnected: (connection: Connection) => void;
  /** Providers already connected (hidden). */
  exclude?: readonly ProviderId[];
  /** Adding a backup: different title, and a way back to the chat. */
  backupMode?: boolean;
  onCancel?: () => void;
}

export function ConnectPanel({
  onConnected,
  exclude = [],
  backupMode,
  onCancel,
}: ConnectPanelProps) {
  const show = (p: ProviderId) => !exclude.includes(p);
  return (
    <div className="dc-connect">
      <h3 className="dc-connect__title">
        {backupMode ? t("connect.backupTitle") : t("connect.title")}
      </h3>
      {backupMode && <p className="dc-muted dc-small">{t("connect.backupIntro")}</p>}
      {show("gemini") && <GeminiCard onConnect={onConnected} />}
      {show("groq") && <GroqCard onConnect={onConnected} />}
      {show("anthropic") && !backupMode && (
        <details className="dc-advanced">
          <summary>{t("connect.advanced")}</summary>
          <ClaudeCard onConnect={onConnected} />
        </details>
      )}
      {onCancel && (
        <button type="button" className="dc-button dc-button--ghost" onClick={onCancel}>
          {t("connect.cancel")}
        </button>
      )}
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

/** A provider card: steps, key field, connect button, errors. */
function KeyCard(props: {
  idPrefix: string;
  title: string;
  subtitle: string;
  step1: string;
  linkLabel: string;
  linkUrl: string;
  step2: string;
  submitLabel: string;
  note: string;
  extra?: React.ReactNode;
  connect: (key: string) => Promise<Connection>;
  onConnect: (c: Connection) => void;
}) {
  const [apiKey, setApiKey] = useState("");
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const key = apiKey.trim();
    if (!key || testing) return;
    setTesting(true);
    setError(null);
    try {
      props.onConnect(await props.connect(key));
    } catch (e) {
      setError(describeError(e));
    } finally {
      setTesting(false);
    }
  };

  return (
    <form className="dc-card" onSubmit={submit}>
      <p className="dc-card__title">{props.title}</p>
      <p className="dc-muted dc-small">{props.subtitle}</p>
      <p className="dc-step">{props.step1}</p>
      <a className="dc-link" href={props.linkUrl} target="_blank" rel="noreferrer noopener">
        {props.linkLabel} ↗
      </a>
      <KeyField
        id={`${props.idPrefix}-key`}
        label={props.step2}
        placeholder={t("connect.gemini.keyPlaceholder")}
        value={apiKey}
        onChange={setApiKey}
      />
      {props.extra}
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
        {testing ? t("connect.testing") : props.submitLabel}
      </button>
      <p className="dc-muted dc-small dc-note">{props.note}</p>
    </form>
  );
}

function GeminiCard({ onConnect }: { onConnect: (c: Connection) => void }) {
  return (
    <KeyCard
      idPrefix="dc-gemini"
      title={t("connect.gemini.title")}
      subtitle={t("connect.gemini.subtitle")}
      step1={t("connect.gemini.step1")}
      linkLabel={t("connect.gemini.step1.link")}
      linkUrl={AI_STUDIO_URL}
      step2={t("connect.gemini.step2")}
      submitLabel={t("connect.gemini.submit")}
      note={t("connect.gemini.free")}
      onConnect={onConnect}
      connect={async (key) => {
        // Listing the models is free and proves the key works.
        const model = pickDefaultModel(await listGeminiModels(key));
        if (!model) throw new ProviderError("not_found", "");
        return { provider: "gemini", apiKey: key, model: model.id, modelLabel: model.label };
      }}
    />
  );
}

function GroqCard({ onConnect }: { onConnect: (c: Connection) => void }) {
  return (
    <KeyCard
      idPrefix="dc-groq"
      title={t("connect.groq.title")}
      subtitle={t("connect.groq.subtitle")}
      step1={t("connect.groq.step1")}
      linkLabel={t("connect.groq.step1.link")}
      linkUrl={GROQ_KEYS_URL}
      step2={t("connect.gemini.step2")}
      submitLabel={t("connect.gemini.submit")}
      note={t("connect.groq.free")}
      onConnect={onConnect}
      connect={async (key) => {
        const [model] = await listOpenAIModels(GROQ, key);
        if (!model) throw new ProviderError("not_found", "");
        return { provider: "groq", apiKey: key, model: model.id, modelLabel: model.label };
      }}
    />
  );
}

function ClaudeCard({ onConnect }: { onConnect: (c: Connection) => void }) {
  const [model, setModel] = useState(DEFAULT_CLAUDE_MODEL);
  return (
    <KeyCard
      idPrefix="dc-claude"
      title={t("connect.claude.title")}
      subtitle={t("connect.claude.subtitle")}
      step1={t("connect.step1")}
      linkLabel={t("connect.step1.link")}
      linkUrl={CLAUDE_CONSOLE_URL}
      step2={t("connect.step2")}
      submitLabel={t("connect.submit")}
      note={t("connect.billing")}
      onConnect={onConnect}
      extra={
        <>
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
        </>
      }
      connect={async (key) => {
        // A free call that proves the key works before we save anything.
        await new AnthropicProvider({ apiKey: key, model }).verify();
        const label = CLAUDE_MODELS.find((m) => m.id === model)?.label ?? model;
        return { provider: "anthropic", model, modelLabel: label, apiKey: key };
      }}
    />
  );
}
