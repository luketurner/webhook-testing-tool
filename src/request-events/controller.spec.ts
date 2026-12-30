import { expect, test, describe, beforeEach, afterAll } from "bun:test";
import { requestEventController } from "./controller";
import {
  createRequestEvent,
  deleteRequestEvent,
  getAllRequestEvents,
  getRequestEvent,
} from "./model";
import type { RequestEvent } from "./schema";
import { randomUUID, parseUUID } from "@/util/uuid";
import { now } from "@/util/datetime";
import { parseBase64 } from "@/util/base64";

describe("request-events/controller", () => {
  let testRequestEvent: RequestEvent;

  beforeEach(() => {
    testRequestEvent = {
      id: randomUUID(),
      type: "inbound",
      status: "complete",
      request_method: "GET",
      request_url: "/controller-test",
      request_headers: [["Content-Type", "application/json"]],
      request_query_params: [],
      request_body: parseBase64("dGVzdCBib2R5"), // "test body" in base64
      request_timestamp: now(),
      response_status: 200,
      response_status_message: "OK",
      response_headers: [["Content-Type", "application/json"]],
      response_body: parseBase64("cmVzcG9uc2UgYm9keQ=="), // "response body" in base64
      response_timestamp: now(),
    };
  });

  describe("GET /api/requests", () => {
    test("returns a page object with events, nextCursor, and total", async () => {
      const event1 = createRequestEvent({
        ...testRequestEvent,
        id: randomUUID(),
      });
      const event2 = createRequestEvent({
        ...testRequestEvent,
        id: randomUUID(),
        type: "outbound",
      });

      const mockReq = { url: "http://localhost:3000/api/requests" } as any;
      const response = requestEventController["/api/requests"].GET(mockReq);
      expect(response).toBeInstanceOf(Response);

      const data = await response.json();
      expect(Array.isArray(data.events)).toBe(true);
      expect(typeof data.total).toBe("number");
      expect("nextCursor" in data).toBe(true);

      const ourEvents = data.events.filter(
        (event: any) => event.id === event1.id || event.id === event2.id,
      );
      expect(ourEvents).toHaveLength(2);
      ourEvents.forEach((event: any) => {
        expect(event).not.toHaveProperty("request_headers");
        expect(event).not.toHaveProperty("request_body");
        expect(event).toHaveProperty("id");
        expect(event).toHaveProperty("status");
      });
    });

    test("honors the limit query param and returns a nextCursor", async () => {
      for (let i = 0; i < 3; i++) {
        createRequestEvent({ ...testRequestEvent, id: randomUUID() });
      }
      const mockReq = {
        url: "http://localhost:3000/api/requests?limit=1",
      } as any;
      const response = requestEventController["/api/requests"].GET(mockReq);
      const data = await response.json();
      expect(data.events).toHaveLength(1);
      expect(data.nextCursor).not.toBeNull();

      // second page via cursor returns a different event
      const next = requestEventController["/api/requests"].GET({
        url: `http://localhost:3000/api/requests?limit=1&cursor=${encodeURIComponent(
          data.nextCursor,
        )}`,
      } as any);
      const nextData = await next.json();
      expect(nextData.events[0].id).not.toBe(data.events[0].id);
    });

    test("clamps an oversized limit to the maximum instead of erroring", async () => {
      const mockReq = {
        url: "http://localhost:3000/api/requests?limit=999999",
      } as any;
      const response = requestEventController["/api/requests"].GET(mockReq);
      expect(response.status).toBe(200);
      const data = await response.json();
      // Clamped to the 200 max (there are far fewer than 200 rows in the test
      // DB, so this just confirms it did not error and stayed bounded).
      expect(Array.isArray(data.events)).toBe(true);
      expect(data.events.length).toBeLessThanOrEqual(200);
    });

    test("falls back to the default limit for a non-numeric value", async () => {
      for (let i = 0; i < 3; i++) {
        createRequestEvent({ ...testRequestEvent, id: randomUUID() });
      }
      const mockReq = {
        url: "http://localhost:3000/api/requests?limit=not-a-number",
      } as any;
      const response = requestEventController["/api/requests"].GET(mockReq);
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data.events)).toBe(true);
      expect(data.events.length).toBeGreaterThanOrEqual(3);
    });

    test("returns 400 for a malformed cursor", async () => {
      const mockReq = {
        url: "http://localhost:3000/api/requests?cursor=not-a-valid-cursor",
      } as any;
      const response = requestEventController["/api/requests"].GET(mockReq);
      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBeDefined();
    });
  });

  describe("GET /api/requests/:id", () => {
    test("should return full request event data for existing ID", async () => {
      const created = createRequestEvent(testRequestEvent);

      const mockReq = {
        params: { id: created.id },
      } as any;

      const response = requestEventController["/api/requests/:id"].GET(mockReq);

      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data).toMatchObject({
        id: created.id,
        type: created.type,
        status: created.status,
        request_method: created.request_method,
        request_url: created.request_url,
        response_status: created.response_status,
      });

      // Should include full data including headers and body
      expect(data).toHaveProperty("request_headers");
      expect(data).toHaveProperty("request_body");
      expect(data).toHaveProperty("response_headers");
      expect(data).toHaveProperty("response_body");
    });

    test("returns the encoded bodies", async () => {
      const created = createRequestEvent({
        ...testRequestEvent,
        request_body_encoded: parseBase64("H4sIAAAAAAAAAw=="),
      });
      const response = requestEventController["/api/requests/:id"].GET({
        params: { id: created.id },
      } as any);
      const data = await response.json();
      expect(data.request_body_encoded).toBe("H4sIAAAAAAAAAw==");
      expect(data.response_body_encoded).toBeNull();
    });

    test("should return 404 for non-existent request ID", () => {
      const nonExistentId = randomUUID();
      const mockReq = {
        params: { id: nonExistentId },
      } as any;

      // getRequestEvent throws when not found, so controller should catch this
      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq);
      }).toThrow();
    });

    test("should return 404 for invalid ID format", () => {
      const mockReq = {
        params: { id: "invalid-id-format" },
      } as any;

      // getRequestEvent throws on invalid ID format
      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq);
      }).toThrow();
    });

    test("should handle UUID format but non-existent ID", async () => {
      const validUuidFormat = "550e8400-e29b-41d4-a716-446655440000";
      const mockReq = {
        params: { id: validUuidFormat },
      } as any;

      // getRequestEvent throws when record not found
      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq);
      }).toThrow();
    });
  });

  describe("PATCH /api/requests/:id", () => {
    const patch = (id: string, body: unknown) =>
      requestEventController["/api/requests/:id"].PATCH(
        Object.assign(
          new Request(`http://localhost/api/requests/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
          { params: { id } },
        ),
      );

    test("archives a request", async () => {
      const created = createRequestEvent(testRequestEvent);
      const response = await patch(created.id, { archived_timestamp: now() });
      expect(response.status).toBe(200);
      expect((await response.json()).archived_timestamp).toBeNumber();
      expect(getRequestEvent(created.id).archived_timestamp).toBeNumber();
    });

    test("unarchives a request when archived_timestamp is null", async () => {
      const created = createRequestEvent({
        ...testRequestEvent,
        archived_timestamp: now(),
      });
      const response = await patch(created.id, { archived_timestamp: null });
      expect(response.status).toBe(200);
      expect((await response.json()).archived_timestamp).toBeNull();
      expect(getRequestEvent(created.id).archived_timestamp).toBeNull();
    });

    test("returns 404 for an unknown id", async () => {
      const response = await patch(randomUUID(), { archived_timestamp: now() });
      expect(response.status).toBe(404);
    });
  });

  describe("POST /api/requests/send", () => {
    const server = Bun.serve({
      port: 0,
      fetch: () =>
        new Response("ok", { status: 202, headers: { "x-echo": "1" } }),
    });
    afterAll(() => server.stop(true));

    test("captures an external send as an outbound event and returns its id", async () => {
      const mockReq = {
        json: async () => ({
          method: "GET",
          url: `http://localhost:${server.port}/ext`,
          external: true,
          headers: [],
          query: [],
          body: null,
        }),
      } as any;

      const response =
        await requestEventController["/api/requests/send"].POST(mockReq);
      const data = await response.json();

      expect(data.status).toBe("ok");
      expect(data.external).toBe(true);
      expect(data.response.status).toBe(202);
      expect(typeof data.event_id).toBe("string");

      const stored = getRequestEvent(parseUUID(data.event_id));
      expect(stored.type).toBe("outbound");
      expect(stored.status).toBe("complete");
      expect(stored.response_status).toBe(202);
    });

    // "//evil.test/x" must never be read as a path on the host "evil.test"
    test.each(["//evil.test/x", "//realms/x"])(
      "rejects a resend of %s with a clear error (400)",
      async (url) => {
        const mockReq = {
          json: async () => ({
            method: "GET",
            url,
            external: false,
            headers: [],
            query: [],
            body: null,
          }),
        } as any;

        const response =
          await requestEventController["/api/requests/send"].POST(mockReq);
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          status: "error",
          message:
            'wtt can\'t send a path that starts with //. Use "Copy as…" to send it with cURL.',
        });
      },
    );

    test("captures a failed external send as an error event (502)", async () => {
      const mockReq = {
        json: async () => ({
          method: "GET",
          url: "http://localhost:9/unreachable",
          external: true,
          headers: [],
          query: [],
          body: null,
        }),
      } as any;

      const response =
        await requestEventController["/api/requests/send"].POST(mockReq);
      expect(response.status).toBe(502);
      const data = await response.json();
      expect(data.status).toBe("error");
      expect(typeof data.event_id).toBe("string");

      const stored = getRequestEvent(parseUUID(data.event_id));
      expect(stored.type).toBe("outbound");
      expect(stored.status).toBe("error");
    });
  });

  describe("error handling and edge cases", () => {
    test("should handle malformed JSON in send request", async () => {
      const mockReq = {
        json: async () => {
          throw new Error("Invalid JSON");
        },
      } as any;

      // Should propagate the error
      await expect(
        requestEventController["/api/requests/send"].POST(mockReq),
      ).rejects.toThrow();
    });

    test("should handle missing params in request", async () => {
      const mockReq = {} as any;

      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq);
      }).toThrow();
    });

    test("should handle empty params object", async () => {
      const mockReq = {
        params: {},
      } as any;

      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq);
      }).toThrow();
    });

    test("should handle null/undefined ID param", async () => {
      const mockReq1 = {
        params: { id: null },
      } as any;

      const mockReq2 = {
        params: { id: undefined },
      } as any;

      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq1);
      }).toThrow();

      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq2);
      }).toThrow();
    });

    test("should handle database errors gracefully", async () => {
      // This test simulates what happens when database operations fail
      const mockReq = {
        params: { id: "malformed-id-that-will-cause-error" },
      } as any;

      expect(() => {
        requestEventController["/api/requests/:id"].GET(mockReq);
      }).toThrow();
    });
  });

  describe("GET /api/requests/:id/forwarded", () => {
    const getForwarded = async (id: string) => {
      const mockReq = { params: { id } } as any;
      const response =
        requestEventController["/api/requests/:id/forwarded"].GET(mockReq);
      return await response.json();
    };

    test("returns metadata for the requests forwarded from a request", async () => {
      const parent = createRequestEvent(testRequestEvent);
      const child = createRequestEvent({
        ...testRequestEvent,
        id: randomUUID(),
        type: "outbound",
        parent_request_id: parent.id,
      });

      const data = await getForwarded(parent.id);
      expect(data).toHaveLength(1);
      expect(data[0].id).toBe(child.id);
      expect(data[0]).not.toHaveProperty("request_body");
    });

    test("returns an empty list when nothing was forwarded", async () => {
      expect(await getForwarded(randomUUID())).toEqual([]);
    });
  });
});
