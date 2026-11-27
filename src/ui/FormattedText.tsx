/**
 * Displays an AI answer: keeps line breaks and renders **bold**.
 * Deliberately tiny (no markdown library, no HTML injection: we only ever
 * create text nodes and <strong> elements, so model output can't inject code).
 */
import React from "react";

export function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return (
    <div className="dc-text">
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </div>
  );
}
