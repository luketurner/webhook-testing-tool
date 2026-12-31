import { describe, expect, test } from "bun:test";
import {
  EMPTY_SENT,
  processRequest,
  processRequestSafely,
  type ResponseOutcome,
} from "./process-request";
import { getRequestEventsPage } from "@/request-events/model";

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

describe("processRequest()", () => {
  test("answers 500 and saves nothing if the request can't be recorded", async () => {
    const outcomes: ResponseOutcome[] = [];
    await processRequest(
      {
        method: "NOT A METHOD",
        url: "/x",
        headers: [],
        queryParams: [],
        body: null,
        httpVersion: "1.1",
        tlsInfo: null,
        http2Info: null,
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
    expect(getRequestEventsPage({ limit: 10 }).total).toBe(0);
  });
});
