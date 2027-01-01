# longshort login page and dashboard: handoff

Finished Next.js (App Router) code in JavaScript, in the same theme as the landing page. The design is approved.
Your job is to install it and connect it to the app's existing data, not to redesign or rewrite it.

## What is here

| Path | What it is |
| --- | --- |
| `components/app/LoginPage.jsx` | Log in, Sign up and "Check your inbox" |
| `components/app/Dashboard.jsx` | Home and My clips. It shows the first-visit screen by itself when there are no videos |
| `components/app/DashboardDemo.jsx` | The dashboard with sample data and a fake timer, only for previewing |
| `components/app/sample.js` | Sample data. `EXAMPLE` is also shown to new users, so keep it |
| `components/app/app.css` | Styles, scoped under `.ls-login` and `.ls-dash` |
| `components/landing/Header.jsx` | Replaces the landing page's file of the same name. Only the logo changed |
| `public/longshort/` | Photos and fonts. Two photos are new, the rest match the landing page zip |
| `reference/` | Screenshots of the approved design |

No npm packages are needed beyond `next`, `react` and `react-dom`.

## Install

1. Copy `components/app` next to `components/landing`. If the landing page is installed, also replace its `Header.jsx`.
2. Copy `public/longshort` into `public`, merging with the folder that is already there.
3. If a shared layout adds its own sidebar, header, padding or max-width, keep those off these routes.
4. Set the `body` background to `#0e0e10` for these routes.

To preview without data, make a temporary route that renders `<DashboardDemo />` (a user with videos) or `<DashboardDemo empty />` (first visit).

## Connect the login page

Render it from a client component. Keep the app's current authentication. Do not write a new one.

```jsx
<LoginPage
  mode="login"                               // or "signup" for the sign-up route
  onGoogle={(mode) => startGoogleSignIn()}   // the app's existing function
  onEmailLink={(email, mode) => sendLink(email)}
  links={{ landing: '/', terms: '/terms', privacy: '/privacy' }}
  helpEmail="OWNER TO CONFIRM"
/>
```

Both functions should return a promise and **throw when they fail**. Some libraries, Supabase included, return `{ error }` instead of throwing, so check it and throw. Otherwise the page will say a link was sent when it wasn't.

## Connect the dashboard

```jsx
<Dashboard
  projects={projects}        // newest first. An empty list shows the first-visit screen
  job={job}                  // { percent: 0-100, label?: string } while a video is processing, otherwise null
  freeLeft={3}               // free videos left this month. Leave out for paid plans
  returning={false}          // true if this person had videos before
  view="home" onView={fn}    // optional: use them if Home and My clips are separate routes ("home" | "clips")
  onLink={(url) => ...}      // start from a link
  onUpload={(file) => ...}   // start from a file
  onStop={() => ...}         // leave out to hide Stop
  onDelete={(projectId) => ...}
  onUndo={() => ...}         // leave out unless a deleted video can really be restored
  onDownload={(short, project) => ...}
  onLogout={() => ...}
  links={{ landing: '/', settings: '/settings' }}
/>
```

Each function may return a promise and should throw when it fails. The page then shows a message.

One project:

```js
{
  id: 'abc', title: 'Video title', duration: 3130,       // seconds
  added: 'today', deletesIn: '22 hours',                 // ready-made text. deletesIn is optional
  image: 'wide thumbnail address, 16:9',
  shorts: [{
    id: 's1', start: 252, length: 38,                    // seconds
    score: 'Good', title: 'Title for posting',
    image: 'vertical thumbnail address, 9:16',
    frame: 'wide picture at that moment, 16:9',          // optional, falls back to the project image
    alt: 'what the wide picture shows',                  // optional
    caption: 'words drawn over the thumbnail'            // optional: leave out if captions are already in the picture
  }]
}
```

- **Wait for the first load.** An empty `projects` list means a new user. While data is loading, do not render the dashboard with `[]`, or everyone will see the welcome screen for a moment.
- **Progress must be real.** If the backend only reports stages, use the start of each: listening 0, finding moments 30, cutting 72, captions 90. Never use a timer.
- The list of supported sites is in `WORKS`, at the top of `StartBox.jsx`. Make it match what the backend accepts.

## Security

Checks in the browser are only for convenience. On the server:

- Protect the dashboard and every action by session, not by hiding pages.
- Load, download and delete a project only if it belongs to the signed-in user. With Supabase, use Row Level Security.
- Limit how often sign-in links can be requested, per email and per IP address. Reply the same way whether or not the account exists.
- After sign-in, redirect only to addresses inside the app.
- Allow only supported video hosts, and block private and local addresses.
- Check each file's real type and size, and count the monthly limit on the server.
- Give downloads short-lived signed links.

## Do not change

Colours, spacing, type, wording, layout, and the numbers in `strip.js`. Plain `<img>` tags are intended. ESLint may warn about them.

## Before launch

- [ ] Delete `DashboardDemo.jsx`, `SECOND` in `sample.js`, and any preview route
- [ ] Replace the placeholder photos in `public/longshort`. The landing page's HANDOFF.md lists the sizes. Also `wide-pink-wall.webp`, 1120 x 630, and `login-still.webp`, 1000 x 1125
- [ ] Settings, Terms and Privacy pages exist

## Check before finishing

- [ ] `npm run build` passes, and no errors in the browser console
- [ ] Screens match `reference/` at laptop and phone widths, with no sideways scrolling
- [ ] Google and email sign-in both work, and a failed email shows an error, not "Check your inbox"
- [ ] A new account sees the first-visit screen, and an account with videos never does
- [ ] A real link and a real file both start processing, show progress and end as shorts
- [ ] Copy title, Download, Delete, My clips and Log out work
- [ ] One user cannot open or delete another user's project
