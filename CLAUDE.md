# House tour: notes for working on this project

A walkable three.js tour of a house in two tabs, for planning a renovation. Read README.md first: it says which file changes what.

- **Current state** must stay exactly as it is. `data/current/` is locked and `npm test` checks it.
- **New state** lives in `data/new/`. After a change there run `npm run new` (one to two minutes, needs a C++ compiler) and commit `data/new/built/` with it.
- Before pushing: `npm run build` and `npm test`, then look at the page on computer and phone size.
- Push finished work straight to `main`. No feature branches or pull requests, unless the owner asks.
- Every push to `main` is built and deployed by Cloudflare Workers (`wrangler.jsonc`, same setup as the Campfire repo). A single file may be at most 25 MB there.
- Doors open and close only when tapped. Each opens one way only (`swing` in `doors`, items.js).
- Controls stay minimal: while walking only the round button (and the walking pad on phones). Anything new goes into the panel behind it, and nothing explains itself on screen.
- The repository is public: keep the original plans, scans, addresses and other personal details out of it.
