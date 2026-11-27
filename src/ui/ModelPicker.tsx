/**
 * "Model:" drop-down in the drawer footer. Lets the user switch model
 * (e.g. try a Gemini "Pro" model, or go back to Flash) without reconnecting.
 */
import React, { useEffect, useState } from "react";
import type { Connection } from "../auth/connection";
import { t } from "../i18n";
import { listGeminiModels } from "../providers/gemini";
import { CLAUDE_MODELS } from "../providers/models";

interface Option {
  id: string;
  label: string;
}

interface ModelPickerProps {
  connection: Connection;
  onChange: (connection: Connection) => void;
}

export function ModelPicker({ connection, onChange }: ModelPickerProps) {
  const current: Option = { id: connection.model, label: connection.modelLabel };
  const [options, setOptions] = useState<Option[]>(
    connection.provider === "anthropic" ? [...CLAUDE_MODELS] : [current],
  );

  // Gemini: ask Google which models this key can use (free call, once).
  useEffect(() => {
    if (connection.provider !== "gemini") return;
    let cancelled = false;
    listGeminiModels(connection.apiKey)
      .then((models) => {
        if (!cancelled && models.length > 0) setOptions(models);
      })
      .catch(() => {}); // keep the current model only; the chat will show any real error
    return () => {
      cancelled = true;
    };
  }, [connection.provider, connection.apiKey]);

  // Always show the current model, even if the list doesn't contain it.
  const list = options.some((o) => o.id === current.id) ? options : [current, ...options];

  return (
    <label className="dc-model-picker dc-small" title={t("settings.modelHint")}>
      <span className="dc-muted">{t("settings.model")}</span>
      <select
        className="dc-select"
        value={connection.model}
        onChange={(event) => {
          const picked = list.find((o) => o.id === event.target.value);
          if (picked) onChange({ ...connection, model: picked.id, modelLabel: picked.label });
        }}
      >
        {list.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
