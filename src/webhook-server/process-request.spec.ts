import { describe, expect, test } from "bun:test";
import {
  EMPTY_SENT,
  processRequestSafely,
  type ResponseOutcome,
} from "./process-request";

describe("processRequestSafely()", () => {
  test("answers 500 if a request can't be normalized", async () => {
    const outcomes: ResponseOutcome[] = [];
    await processRequestSafely(
      () => {
        throw new Error("Can't normalize");
      },
      {
        send: async (outcome) => {
          outcomes.push(outcome);
          return EMPTY_SENT;
        },
      },
    );
    expect(outcomes).toEqual([
      { kind: "http", status: 500, headers: [], body: null },
    ]);
  });
});
