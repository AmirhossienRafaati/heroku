import http from "node:http";
import https from "node:https";

const TARGET_BASE = (process.env.TARGET_DOMAIN || "").replace(/\/$/, "");
const PORT = process.env.PORT || 3000;

const STRIP_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
]);

function firstHeaderValue(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function buildForwardHeaders(requestHeaders) {
  const headers = {};
  let clientIp = null;

  for (const [key, value] of Object.entries(requestHeaders)) {
    const k = key.toLowerCase();
    if (STRIP_HEADERS.has(k)) continue;
    if (value === undefined) continue;

    if (k === "x-real-ip") {
      clientIp = firstHeaderValue(value);
      continue;
    }

    if (k === "x-forwarded-for") {
      if (!clientIp) clientIp = firstHeaderValue(value);
      continue;
    }

    headers[k] = value;
  }

  if (clientIp) headers["x-forwarded-for"] = clientIp;
  return headers;
}

function writeRelayError(response, status, message) {
  if (response.headersSent) {
    response.destroy();
    return;
  }

  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  response.end(message);
}

const server = http.createServer((request, response) => {
  if (!TARGET_BASE) {
    writeRelayError(response, 500, "Misconfigured: TARGET_DOMAIN is not set");
    return;
  }

  let targetUrl;
  try {
    const incomingUrl = new URL(request.url || "/", "http://localhost");
    targetUrl = new URL(TARGET_BASE + incomingUrl.pathname + incomingUrl.search);
  } catch {
    writeRelayError(response, 502, "Bad Gateway: Invalid Relay Target");
    return;
  }

  const transport = targetUrl.protocol === "https:" ? https : targetUrl.protocol === "http:" ? http : null;
  if (!transport) {
    writeRelayError(response, 502, "Bad Gateway: Unsupported Relay Target");
    return;
  }

  const upstreamRequest = transport.request(
    targetUrl,
    {
      method: request.method,
      headers: buildForwardHeaders(request.headers),
    },
    (upstreamResponse) => {
      const responseHeaders = { ...upstreamResponse.headers };
      delete responseHeaders["transfer-encoding"];

      response.writeHead(upstreamResponse.statusCode || 502, responseHeaders);
      upstreamResponse.pipe(response);
    },
  );

  upstreamRequest.on("error", () => {
    writeRelayError(response, 502, "Bad Gateway: Relay Failed");
  });

  request.on("error", () => {
    upstreamRequest.destroy();
  });

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  if (hasBody) {
    request.pipe(upstreamRequest);
  } else {
    upstreamRequest.end();
  }
});

server.listen(PORT, () => {
  console.log(`Heroku relay listening on port ${PORT}`);
});
