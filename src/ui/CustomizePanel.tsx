/**
 * 🎨 Customize the orb: icon (incl. 8-bit pixel art), color, animation.
 * Changes apply live to the real orb and are saved locally.
 */
import React, { useEffect, useState } from "react";
import { t } from "../i18n";
import {
  type Appearance,
  DEFAULT_APPEARANCE,
  type OrbAnimation,
  appearanceStore,
  saveAppearance,
} from "../settings/appearance";
import { storage } from "../spotify/spicetify";
import { ORB_ICONS, iconSvg } from "./orbIcons";

const COLORS = ["#1ed760", "#ffffff", "#ff4f9a", "#a970ff", "#ff9f1c", "#2ec4ff", "#ffd60a"];
const ANIMATIONS: {
  id: OrbAnimation;
  key: "look.anim.none" | "look.anim.pulse" | "look.anim.music";
}[] = [
  { id: "music", key: "look.anim.music" },
  { id: "pulse", key: "look.anim.pulse" },
  { id: "none", key: "look.anim.none" },
];

/** Our own static SVG strings (orbIcons.ts), never user input: safe to inject. */
const Svg = ({ markup }: { markup: string }) => (
  <span dangerouslySetInnerHTML={{ __html: markup }} />
);

export function CustomizePanel({ onBack }: { onBack: () => void }) {
  const [look, setLook] = useState<Appearance>(appearanceStore.get());
  useEffect(() => appearanceStore.subscribe(setLook), []);

  const update = (patch: Partial<Appearance>) => {
    const next = { ...look, ...patch };
    saveAppearance(storage, next);
    appearanceStore.set(next);
  };

  // The preview always shows the animation as if music were playing.
  const previewClass = `dc-look-preview${look.animation === "none" ? "" : " dc-orb--pulse"}`;

  return (
    <div className="dc-stats">
      <button type="button" className="dc-link-button" onClick={onBack}>
        {t("connect.cancel")}
      </button>
      <h3 className="dc-connect__title">{t("look.title")}</h3>

      <div
        className={previewClass}
        style={look.color ? ({ "--dc-orb-color": look.color } as React.CSSProperties) : undefined}
      >
        <Svg markup={iconSvg(look.icon)} />
      </div>

      <p className="dc-step">{t("look.icon")}</p>
      <div className="dc-look-grid">
        {ORB_ICONS.map((icon) => (
          <button
            key={icon.id}
            type="button"
            className={`dc-look-choice${look.icon === icon.id ? " dc-look-choice--active" : ""}`}
            aria-pressed={look.icon === icon.id}
            onClick={() => update({ icon: icon.id })}
          >
            <Svg markup={icon.svg} />
            <span className="dc-small">{t(icon.labelKey)}</span>
          </button>
        ))}
      </div>

      <p className="dc-step">{t("look.color")}</p>
      <div className="dc-row">
        <button
          type="button"
          className={`dc-swatch dc-swatch--theme${look.color === null ? " dc-swatch--active" : ""}`}
          title={t("look.color.theme")}
          aria-label={t("look.color.theme")}
          onClick={() => update({ color: null })}
        />
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`dc-swatch${look.color === color ? " dc-swatch--active" : ""}`}
            style={{ background: color }}
            aria-label={color}
            onClick={() => update({ color })}
          />
        ))}
        <input
          type="color"
          className="dc-color-input"
          title={t("look.color.custom")}
          aria-label={t("look.color.custom")}
          value={look.color ?? "#1ed760"}
          onChange={(e) => update({ color: e.target.value })}
        />
      </div>

      <p className="dc-step">{t("look.animation")}</p>
      <div className="dc-models" role="radiogroup">
        {ANIMATIONS.map((a) => (
          <label
            key={a.id}
            className={`dc-model${look.animation === a.id ? " dc-model--active" : ""}`}
          >
            <input
              type="radio"
              name="dc-animation"
              checked={look.animation === a.id}
              onChange={() => update({ animation: a.id })}
            />
            <span>{t(a.key)}</span>
          </label>
        ))}
      </div>

      <button
        type="button"
        className="dc-button dc-button--ghost dc-small"
        onClick={() => update(DEFAULT_APPEARANCE)}
      >
        {t("look.reset")}
      </button>
    </div>
  );
}
