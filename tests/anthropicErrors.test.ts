import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { toProviderError } from "../src/providers/anthropic";
import { ProviderError } from "../src/providers/types";

const headers = new Headers();

describe("toProviderError", () => {
  it.each([
    [new Anthropic.AuthenticationError(401, {}, "bad key", headers), "auth"],
    [new Anthropic.PaymentRequiredError(402, {}, "pay", headers), "credits"],
    [new Anthropic.PermissionDeniedError(403, {}, "no", headers), "permission"],
    [new Anthropic.NotFoundError(404, {}, "missing", headers), "not_found"],
    [new Anthropic.RateLimitError(429, {}, "slow down", headers), "rate_limit"],
    [new Anthropic.InternalServerError(529, {}, "overloaded", headers), "overloaded"],
    [new Anthropic.BadRequestError(400, {}, "credit balance too low", headers), "unknown"],
    [new Anthropic.APIConnectionError({ message: "offline" }), "network"],
    [new Anthropic.APIUserAbortError(), "aborted"],
    [new Error("boom"), "unknown"],
  ])("maps %o to %s", (error, code) => {
    expect(toProviderError(error).code).toBe(code);
  });

  it("keeps the API message for generic errors", () => {
    // Shape of a real API error body.
    const body = {
      type: "error",
      error: { type: "invalid_request_error", message: "Your credit balance is too low." },
    };
    const err = new Anthropic.BadRequestError(400, body, undefined, headers);
    expect(toProviderError(err).message).toBe("Your credit balance is too low.");
  });

  it("passes ProviderError through", () => {
    const original = new ProviderError("refusal", "x");
    expect(toProviderError(original)).toBe(original);
  });
});
