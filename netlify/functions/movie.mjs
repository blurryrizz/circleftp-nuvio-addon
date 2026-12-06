const API_BASE = "http://new.circleftp.net:5000";
const ALLOWED_MEDIA_HOSTS = new Set(["index.circleftp.net"]);

export default async (request) => {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^\\d+$/.test(id)) return json({ error: "A numeric movie ID is required." }, 400);

  try {
    const response = await fetch(new URL(`/api/posts/${id}`, API_BASE), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) return json({ error: `CircleFTP returned HTTP ${response.status}` }, 502);
    const post = await response.json();
    const raw = typeof post.content === "string" ? post.content : "";
    const urls = raw.match(/https?:\\/\\/[^\\s"'<>]+/g) || [];
    const streamUrl = urls.map((value) => {
      try {
        const parsed = new URL(value.replace(/[),.;]+$/, ""));
        return ALLOWED_MEDIA_HOSTS.has(parsed.hostname) ? parsed.href : "";
      } catch { return ""; }
    }).find(Boolean);

    if (!streamUrl) return json({ error: "No supported direct CircleFTP video URL was found." }, 404);
    return json({
      id,
      title: post.title || post.name || "CircleFTP video",
      description: post.description || "",
      streamUrl
    });
  } catch {
    return json({
      error: "The hosted function could not reach CircleFTP. The deployment environment may not have BDIX access."
    }, 502);
  }
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*"
    }
  });
}
