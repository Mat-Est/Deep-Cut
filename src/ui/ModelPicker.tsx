/**
 * Model drop-down for one connection (footer). Lets the user switch model
 * without reconnecting; the list comes from the provider itself (free call).
 */
import React, { useEffect, useState } from "react";
import type { Connection } from "../auth/connection";
import { t } from "../i18n";
import { listGeminiModels } from "../providers/gemini";
import { CLAUDE_MODELS } from "../providers/models";
import { GROQ, listOpenAIModels } from "../providers/openaiCompatible";

interface Option {
  id: string;
  label: string;
}

function loadOptions(connection: Connection): Promise<Option[]> {
  switch (connection.provider) {
    case "gemini":
      return listGeminiModels(connection.apiKey);
    case "groq":
      return listOpenAIModels(GROQ, connection.apiKey);
    case "anthropic":
      return Promise.resolve([...CLAUDE_MODELS]);
  }
}

interface ModelPickerProps {
  connection: Connection;
  onChange: (connection: Connection) => void;
}

export function ModelPicker({ connection, onChange }: ModelPickerProps) {
  const current: Option = { id: connection.model, label: connection.modelLabel };
  const [options, setOptions] = useState<Option[]>([current]);

  useEffect(() => {
    let cancelled = false;
    loadOptions(connection)
      .then((models) => {
        if (!cancelled && models.length > 0) setOptions(models);
      })
      .catch(() => {}); // keep the current model only; the chat shows real errors
    return () => {
      cancelled = true;
    };
    // Reload only when the account changes, not when the model does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection.provider, connection.apiKey]);

  // Always show the current model, even if the list doesn't contain it.
  const list = options.some((o) => o.id === current.id) ? options : [current, ...options];

  return (
    <select
      className="dc-select"
      title={t("settings.modelHint")}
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
  );
}
