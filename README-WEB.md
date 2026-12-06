# Circle — CircleFTP browser

Netlify hosts the static website. A small Node.js backend runs on a computer connected to a CircleFTP-enabled ISP and makes the HTTP API requests from that BDIX connection. The browser receives catalog data and direct media URLs; video files are never proxied through Netlify or the backend.

## 1. Deploy the website

Connect this repository to Netlify and select branch `circleftp-web`.
- Build command: leave blank
- Publish directory: `web`

## 2. Start the BDIX backend on your Windows PC

Requirements: Node.js 18 or newer, and an internet connection that can open CircleFTP.

1. Download the repository ZIP from the `circleftp-web` branch and extract it.
2. Double-click `backend/start.bat`.
3. Keep the terminal window open.
4. In another browser tab on the same PC, open `http://127.0.0.1:8787/api/search?q=Inception`. You should see JSON with movie results.

The backend only exposes two read-only routes: `/api/search` and `/api/movie/:id`. It only contacts the fixed CircleFTP API and only returns stream URLs from `index.circleftp.net`.

## 3. Expose the backend securely with Cloudflare Tunnel

Install `cloudflared` on the PC. For a quick test, open a second Command Prompt and run:

```powershell
cloudflared tunnel --url http://127.0.0.1:8787
```

Cloudflare will print a temporary public HTTPS URL ending in `.trycloudflare.com`. Keep this window open too. A quick-tunnel URL changes when restarted.

For a stable public site, configure a named Cloudflare Tunnel on a domain you control and point its service to `http://127.0.0.1:8787`. Keep the tunnel hostname private to your own deployment configuration.

## 4. Connect Netlify to the tunnel

Edit `web/config.js` and set the HTTPS tunnel URL, without a trailing slash:

```js
window.CIRCLE_API_BASE = "https://your-tunnel-hostname.trycloudflare.com";
```

Commit and push that change to `circleftp-web`. Netlify will redeploy. Then search for Inception on the public site.

## Network and playback notes

- The backend PC must stay on, connected to a CircleFTP-enabled ISP, with both the backend and tunnel running.
- Other users can browse the public Netlify site. Their browsers call the HTTPS tunnel; the backend reaches CircleFTP over the PC's BDIX connection.
- Movie playback remains a direct connection from each visitor's browser/player to the original CircleFTP media host. Each visitor therefore needs CircleFTP access through their own ISP.
- Browser playback can still fail for HTTP media URLs, MKV containers, unsupported codecs, or CircleFTP media-server restrictions. The Open stream fallback is retained.
- CircleFTP currently returns UUID image filenames rather than absolute image URLs. Poster images need the correct CircleFTP image URL pattern before they can be displayed reliably.
- This is a technical integration for content the user is authorized to access. Do not use it to bypass ISP or content-access restrictions.
