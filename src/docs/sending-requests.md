# Sending Requests

You do not need `curl` in another terminal to exercise a handler. `wtt` can send requests to itself, from the dashboard or from an AI agent, and the result lands in the request log like any other request.

## From the dashboard

The **Test Request** page builds a request from a method, a path, headers, query parameters, and a body. Submitting it sends the request to the local webhook server, which records it and runs the matching [handlers](./handlers.md).

The body editor is disabled for `GET`, `HEAD`, and `OPTIONS`. A toast reports the status the webhook server replied with; the request itself appears in the Requests list.

## Resending a captured request

Any request in the log can be sent again. Open it and choose **Resend request**. `wtt` rebuilds the request from what it recorded — method, path, query, headers, body — and sends it fresh, producing a second entry in the log rather than overwriting the first.

A recorded path that starts with `//` can't be resent, because `wtt` would lose the extra slash. Use **Copy as…** and send it with cURL instead. The same goes for a request with a method `wtt` can't send, such as `PROPFIND`: **Resend request** is disabled for it.

This is the fastest way to iterate on a handler: capture a real webhook once from the service you are integrating with, then replay it as you edit.

## Sending to other hosts

By default a request is **internal**: the path field takes an absolute path such as `/my-hook`, and `wtt` sends it to its own webhook server, where it is recorded and run through the matching [handlers](./handlers.md).

Turn on **Send to an external URL** to send the request somewhere else. The field then takes a fully-qualified URL such as `https://example.com/hook`, and the request goes to that host. The two modes are enforced — an internal request must be a path, an external request must be a full URL.

External requests are captured too, as **outbound** events. They appear in the request log with an **Outbound** badge, and you open one to see the request and the response `wtt` received, the same way you inspect an inbound request. A send that never connects is recorded as an errored outbound event. Because `wtt` will send a request anywhere its own network can reach, this is worth remembering before exposing the dashboard.

## From an AI agent

The [MCP server](./mcp.md) exposes the same capability as `send-http-request`, taking a method, a path (or an absolute URL with `external: true`), optional headers and query parameters, and an optional base64-encoded body. Internal sends are captured as inbound events and external sends as outbound events, both inspectable with `get-http-request`. It returns the response status, headers, and base64 body.

An agent can then call `get-http-request` to read back what `wtt` captured, including which handlers ran and what they logged. Sending a request and inspecting its handler executions is the loop an agent uses to debug a handler it just wrote.

## Bodies are base64

Every interface here takes the request body base64-encoded, and returns response bodies the same way. That is what lets you send a body that is not valid text — a protobuf message, a gzipped payload, an image — without the encoding mangling it. The dashboard encodes what you type into the body editor for you.

See [Inspecting requests](./inspecting-requests.md) for reading the captured result.
