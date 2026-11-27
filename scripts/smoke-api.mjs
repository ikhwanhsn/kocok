/**
 * Smoke test against a running `npm run dev` server.
 * Usage: node scripts/smoke-api.mjs
 */
const base = process.env.API_URL || "http://localhost:3000";

async function req(path, init = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
      cookie: globalThis.__cookie || "",
    },
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  if (setCookie.length) {
    globalThis.__cookie = setCookie.map((c) => c.split(";")[0]).join("; ");
  }
  const json = await res.json();
  return { status: res.status, json };
}

const email = `smoke_${Date.now()}@kocok.test`;
const password = "demo123a";

const health = await req("/api/health");
console.log("health", health.status, health.json.data?.status);

const reg = await req("/api/auth/register", {
  method: "POST",
  body: JSON.stringify({
    name: "Smoke Tester",
    email,
    password,
  }),
});
console.log("register", reg.status, reg.json.data?.id);

const me = await req("/api/auth/me");
console.log("me", me.status, me.json.data?.email);

console.log("done");
