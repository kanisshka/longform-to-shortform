# longshort landing page: handoff

This folder holds the finished landing page as Next.js (App Router) code in JavaScript. The design is approved.
Your job is to install it and connect it, not to redesign or rewrite it.

## What is here

| Path | What it is |
| --- | --- |
| `components/landing/` | The page. `LandingPage.jsx` is the entry, with one file per section |
| `components/landing/content.js` | All demo words, photo paths, prices, FAQs and caption styles |
| `components/landing/reel.js` | The 3D film reel in the hero. Plain WebGL2, no library |
| `components/landing/landing.css` | Styles. Everything is scoped under `.ls`, so the rest of the app is not affected |
| `public/longshort/` | All photos and the font files, with font licences |
| `reference/` | Screenshots of the approved design at 1440, 1024 and 390 px wide |

No npm packages are needed beyond `next`, `react` and `react-dom`.

## Install

1. Copy `components/landing` into the project's components folder (`src/components/landing` if the project uses `src`).
2. Copy `public/longshort` into the project's `public` folder. Keep the folder name: the paths start with `/longshort/`.
3. In the home route, render the page:

```jsx
import LandingPage from '@/components/landing/LandingPage'; // or a relative path

export default function Page() {
  return <LandingPage />;
}
```

4. If the app's shared layout adds its own header, footer, padding or max-width, keep those off this route. The page has its own header and footer and must run edge to edge.
5. Set the `body` background to `#0e0e10` for this route, so no white shows when the page is over-scrolled.

## Connect

`LandingPage` takes one optional prop, `actions`. Use the app's existing code for each. Do not build new flows.

| Action | When it runs |
| --- | --- |
| `onLink(url)` | A valid http or https link is submitted, in the hero or the closing banner |
| `onUpload(file)` | A file is chosen with "Upload a file" |
| `onChoosePlan(name, period)` | A plan button is pressed. `period` is `monthly` or `yearly` |
| `loginHref` | Address for the "Log in" link |

These are functions, so pass them from a small client component (`'use client'`) that wraps `LandingPage`.
The footer links About, Contact, Privacy and Terms still point to `#top` in `Footer.jsx`.

## Security

The link and file checks in the browser are only for convenience. On the server:

- Check the link again: allow only the video hosts the product supports, and block private and local addresses.
- Check the file's real type and size again. The page promises up to 4 GB.
- Never trust a plan name or price sent from the browser.
- Keep secret keys out of client components and out of `NEXT_PUBLIC_` variables.

## Do not change

- Colours, spacing, type, wording and layout.
- The reel's numbers in `reel.js`: the path, camera, shaders and speeds were tuned by eye.
- `useMotion.js`: Pause and the visitor's "reduce motion" setting both depend on it.
- Plain `<img>` tags. ESLint may warn about them. The pictures are already sized and compressed.

## Photos

There are no video files. The movement is photos animated by code. The photos are placeholders that need replacing before launch.
To swap one, save the new picture over the old file with the same name and shape:

- `short-*.webp`: 608 x 1080 (9:16)
- `wide-red-jumper`, `wide-laugh`, `wide-braids`, `wide-beanie`: 1120 x 630 (16:9)
- `wide-table.webp`: 1760 x 990 (16:9)
- `reel-frames.webp`: 2048 x 864, one sheet of 12 frames, 4 across and 3 down, each 512 x 288
- `reel-still.webp`: 1800 x 1000, shown while the reel loads and where WebGL2 is missing
- `closing.webp`: 900 x 1350, on a plain blue wall that matches `#0a6897`

If a photo changes, update its description (`alt`) too.

## Still to fill in `content.js`

Three FAQ answers are in [brackets]: clip length, turning captions off, and languages. Ask the owner. Do not guess.

## Check before finishing

- [ ] `npm run build` passes
- [ ] The page matches `reference/` at 1440, 1024 and 390 px, with no sideways scrolling
- [ ] The reel moves, can be dragged, and stops with Pause
- [ ] The crop frame, "ums", hooks, caption styles, billing switch and FAQs respond
- [ ] No errors in the browser console
- [ ] Other pages of the app look the same as before
