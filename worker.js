const MESSAGE_COOLDOWN_MS = 10 * 1000; // 10 seconds between each message per IP
const ipLastMessageAt = new Map();

export function checkRateLimit(ip, now = Date.now()) {
  const lastAt = ipLastMessageAt.get(ip);

  if (typeof lastAt === "number") {
    const elapsed = now - lastAt;
    if (elapsed < MESSAGE_COOLDOWN_MS) {
      const retryAfter = Math.max(1, Math.ceil((MESSAGE_COOLDOWN_MS - elapsed) / 1000));
      return { limited: true, retryAfter };
    }
  }

  ipLastMessageAt.set(ip, now);

  // Periodic cleanup of expired cooldown records
  if (ipLastMessageAt.size > 1000) {
    for (const [key, timestamp] of ipLastMessageAt.entries()) {
      if (now - timestamp >= MESSAGE_COOLDOWN_MS) {
        ipLastMessageAt.delete(key);
      }
    }
  }

  return { limited: false };
}

export function resetRateLimits() {
  ipLastMessageAt.clear();
}

const getCorsHeaders = (request) => {
  const origin = request.headers.get("Origin") || "";
  const allowed = ["https://dexorto1.github.io", "http://localhost:8080", "http://127.0.0.1:8080"];
  const allowOrigin = allowed.includes(origin) ? origin : "https://dexorto1.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Expose-Headers": "Retry-After",
  };
};

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

export default {
  async fetch(request, env) {
    const cors = getCorsHeaders(request);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST" || new URL(request.url).pathname !== "/contact") {
      return json({ error: "Not found" }, 404, cors);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || request.headers.get("x-real-ip") || "unknown";
    const { limited, retryAfter } = checkRateLimit(clientIp);
    if (limited) {
      return json(
        { error: `Rate limit reached: please wait ${retryAfter}s before sending another message.` },
        429,
        { ...cors, "Retry-After": String(retryAfter) }
      );
    }

    try {
      const { name, email, message } = await request.json();
      if (![name, email, message].every((value) => typeof value === "string" && value.trim())) {
        return json({ error: "Name, email, and message are required." }, 400, cors);
      }
      if (name.length > 80 || email.length > 120 || message.length > 2000) {
        return json({ error: "Message is too long." }, 400, cors);
      }
      const webhook = await fetch(env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "dexorto website",
          embeds: [
            {
              title: "New contact form message",
              color: 1457451,
              fields: [
                { name: "Name", value: name.trim() },
                { name: "Email", value: email.trim() },
                { name: "Message", value: message.trim() },
              ],
              timestamp: new Date().toISOString(),
            },
          ],
        }),
      });
      if (!webhook.ok) throw new Error("Discord delivery failed");
      return json({ ok: true }, 200, cors);
    } catch {
      return json({ error: "Unable to send message." }, 500, cors);
    }
  },
};
