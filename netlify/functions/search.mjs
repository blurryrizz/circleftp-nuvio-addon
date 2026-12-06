const API_BASE = "http://new.circleftp.net:5000";

export default async (request) => {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return json({ results: [] });
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

  try {
    const upstream = new URL("/api/posts", API_BASE);
    upstream.searchParams.set("searchTerm", q);
    upstream.searchParams.set("order", "desc");
    const response = await fetch(upstream, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) return json({ error: `CircleFTP returned HTTP ${response.status}` }, 502);
    const payload = await response.json();
    const posts = Array.isArray(payload) ? payload : payload.posts || payload.data || [];
    const results = posts
      .filter((post) => post && post.type === "singleVideo" && /^\\d+$/.test(String(post.id)))
      .map((post) => ({
        id: String(post.id),
        title: post.title || post.name || "Untitled",
        name: post.name || post.title || "Untitled",
        year: post.year || "",
        quality: post.quality || "",
        description: post.description || post.excerpt || "",
        image: absoluteImage(post.image),
        imageSm: absoluteImage(post.imageSm),
        categories: Array.isArray(post.categories) ? post.categories : [],
        type: post.type
      }));
    return json({ results });
  } catch (error) {
    return json({
      error: "The hosted function could not reach CircleFTP. The deployment environment may not have BDIX access.",
      detail: error?.name === "TimeoutError" ? "CircleFTP request timed out." : "Upstream connection failed."
    }, 502);
  }
};

function absoluteImage(value) {
  if (typeof value !== "string") return "";
  try {
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=30",
      "access-control-allow-origin": "*"
    }
  });
}
