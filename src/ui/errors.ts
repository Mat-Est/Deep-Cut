import { t } from "../i18n";
import { ProviderError } from "../providers/types";

/** Turn any error into a sentence a non-technical user can act on. */
export function describeError(error: unknown): string {
  const e = error instanceof ProviderError ? error : null;
  const detail = (e?.message || (error instanceof Error ? error.message : "")).trim();
  switch (e?.code) {
    case "auth":
      return t("error.auth");
    case "permission":
      return t("error.permission", { detail });
    case "credits":
      return t("error.credits");
    case "rate_limit":
      return t("error.rate_limit");
    case "overloaded":
      return t("error.overloaded");
    case "network":
      return t("error.network");
    case "timeout":
      return t("error.timeout");
    case "refusal":
      return t("error.refusal");
    case "not_found":
      return t("error.not_found");
    case "aborted":
      return t("error.aborted");
    case "bad_request":
      return t("error.unknown", { detail: detail || "?" });
    default:
      return t("error.unknown", { detail: detail || "?" });
  }
}
