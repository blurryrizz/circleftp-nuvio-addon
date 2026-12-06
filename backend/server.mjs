import http from "node:http";

const PORT = Number(process.env.PORT || 8787);
const API_BASE = "http://new.circleftp.net:5000";
const MEDIA_HOSTS = new Set(["index.circleftp.net"]);
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 90;
const hits = new Map();

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });

  const forwardedIp = req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwardedIp) ? forwardedIp[0] : String(forwardedIp || "").split(",")[0]).trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) return send(res, 429, { error: "Too many requests. Please wait a minute." });
  recent.push(now);
  hits.set(ip, recent);

  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname === "/api/search") {
      const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
      if (!q) return send(res, 200, { results: [] });
      const upstream = new URL("/api/posts", API_BASE);
      upstream.searchParams.set("searchTerm", q);
      upstream.searchParams.set("order", "desc");
      const response = await fetch(upstream, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) return send(res, 502, { error: `CircleFTP returned HTTP ${response.status}.` });
      const payload = await response.json();
      const posts = Array.isArray(payload) ? payload : payload.posts || payload.data || [];
      const results = posts
        .filter(post => post && post.type === "singleVideo" && /^[0-9]+$/.test(String(post.id)))
        .map(post => ({
          id: String(post.id),
          title: post.title || post.name || "Untitled",
          name: post.name || post.title || "Untitled",
          year: post.year || "",
          quality: post.quality || "",
          description: post.metaData || post.description || "",
          image: imageUrl(post.image),
          imageSm: imageUrl(post.imageSm),
          categories: Array.isArray(post.categories) ? post.categories : [],
          type: post.type
        }));
      return send(res, 200, { results });
    }

    const moviePrefix = "/api/movie/";
    const movieId = url.pathname.startsWith(moviePrefix) ? url.pathname.slice(moviePrefix.length) : "";
    if (/^[0-9]+$/.test(movieId)) {
      const id = movieId;

      const id = match[1];
      const response = await fetch(new URL(`/api/posts/${id}`, API_BASE), { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) return send(res, 502, { error: `CircleFTP returned HTTP ${response.status}.` });
      const post = await response.json();
      const raw = typeof post.content === "string" ? post.content : "";
      const urls = raw.match(/https?:[/][/][^ \t\r\n"\x27<>]+/g) || [];
      const streamUrl = urls.map(value => {
        try {
          const parsed = new URL(value.replace(/[),.;]+$/, ""));
          return MEDIA_HOSTS.has(parsed.hostname) ? parsed.href : "";
        } catch { return ""; }
      }).find(Boolean);
      if (!streamUrl) return send(res, 404, { error: "No supported direct CircleFTP video URL was found." });
      return send(res, 200, { id, title: post.title || post.name || "CircleFTP video", description: post.metaData || post.description || "", streamUrl });
    }

    return send(res, 404, { error: "Not found." });
  } catch (error) {
    console.error("CircleFTP request failed:", error?.message || error);
    return send(res, 502, { error: "The backend could not reach CircleFTP. Check that this PC is connected to a CircleFTP-enabled ISP." });
  }
});

function imageUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "";
  } catch { return ""; }
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Circle backend listening at http://127.0.0.1:${PORT}`);
  console.log("Keep this window open while the website is in use.");
});
