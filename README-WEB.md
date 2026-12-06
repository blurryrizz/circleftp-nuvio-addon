# Circle — CircleFTP browser

A Netlify-hosted discovery UI for CircleFTP-accessible media. The Netlify Functions call the CircleFTP API and return direct media URLs; the site does not proxy or store video files.

## Deploy

- Connect this repository to Netlify.
- Set the production branch to `circleftp-web`.
- Build command: leave blank.
- Publish directory: `web`.
- Functions directory: `netlify/functions` (already configured in `netlify.toml`).

## Important network limitation

The functions call `http://new.circleftp.net:5000`. A Netlify-hosted function may not have BDIX routing or be able to reach this private/provider network. The first search on the deployed site is the connectivity test. If it returns the BDIX connectivity error, keep the frontend on Netlify and move only the small API functions to a BDIX-connected host.

Video files are never proxied through Netlify. The browser receives the original `index.circleftp.net` URL. Browser playback is not guaranteed: some CircleFTP links are plain HTTP and some files are MKV, which browsers may not decode. Use a compatible external player where necessary.

## Local development

This is a static site plus Netlify Functions. Install Netlify CLI and run `netlify dev` from the repository root to test the function routes locally. Local function tests need a network that can access CircleFTP.
