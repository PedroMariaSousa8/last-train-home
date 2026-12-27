import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import current from "../api/current.js";

const read = (path) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Only public assets go upstream, without request details", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (...args) => {
    calls.push(args);
    return new Response("snapshot");
  });
  const result = {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    end(body) {
      this.body = body;
    },
  };
  const request = (asset, method = "GET") =>
    current(
      {
        method,
        query: { asset, place: "private" },
        headers: { cookie: "private", "x-forwarded-for": "192.0.2.1" },
      },
      result,
    );
  for (const key of [
    "../app.js",
    "0.a?key=private",
    ["0.a", "0.s"],
    "https://example.org",
  ]) {
    await request(key);
    assert.equal(result.code, 404);
  }
  await request("0.a", "POST");
  assert.equal(result.code, 405);
  assert.equal(calls.length, 0);
  await request("0.a");
  assert.equal(result.code, 200);
  assert.equal(result.body.toString(), "snapshot");
  assert.equal(calls.length, 1);
  const [[url, options]] = calls;
  assert.equal(
    url,
    "https://raw.githubusercontent.com/PedroMariaSousa8/last-train-home/main/public/0.a",
  );
  assert.equal(options.headers, undefined);
  assert.equal(options.body, undefined);
  assert.equal(options.credentials, "omit");
  assert.equal(options.redirect, "error");
});

test("Offline worker stores only bundled public files and skips query strings", async () => {
  const origin = "https://example.org",
    events = {},
    saved = [];
  const self = {
    location: { origin },
    addEventListener: (k, fn) => (events[k] = fn),
    skipWaiting() {},
  };
  const caches = {
    open: async () => ({ addAll: async (requests) => saved.push(...requests) }),
  };
  runInNewContext(read("public/offline.js"), {
    self,
    location: self.location,
    caches,
    Request,
    URL,
  });
  await events.install({ waitUntil: (promise) => promise });
  for (const r of saved) {
    const u = new URL(r.url);
    assert.equal(u.origin, origin);
    assert.equal(u.search + u.hash, "");
    assert.equal(r.credentials, "omit");
    assert.ok(existsSync(new URL("../public" + u.pathname, import.meta.url)));
  }
  for (const path of ["/privacy.html", "/privacidade.html", "/0.s", "/1.s"]) {
    assert.ok(saved.some((r) => r.url === origin + path));
  }
  for (const url of [
    origin + "/?journey=private",
    origin + "/current/0.s",
    "https://external.example/",
  ]) {
    events.fetch({
      request: new Request(url),
      respondWith: () => assert.fail("Unexpected interception"),
    });
  }
});

test("Both notices have a private contact, complaint route and language switch", () => {
  for (const [name, other] of [
    ["privacy", "privacidade"],
    ["privacidade", "privacy"],
  ]) {
    const html = read("public/" + name + ".html");
    assert.match(html, /href="mailto:[^"]+@[^"]+"/);
    assert.ok(html.includes('href="/' + other + '.html"'));
    assert.ok(html.includes("https://www.cnpd.pt/cidadaos/participacoes/"));
    assert.doesNotMatch(html, /<script|<iframe|<form|src="https?:/);
  }
});
