# Supabase setup

What is needed to build the same Supabase project again, for example in another region or another account.

1. Create a project.
2. Copy its three values into `.env.local` (the names are in `.env.example`): the project URL, the publishable key and the secret key.
3. In the project, open **SQL Editor** and run each file in `migrations/`, oldest first, one at a time. Each file is run once.

A change to the tables is a new file in `migrations/`. A file that has been run is not edited.

**What is written there.** As the app works, it writes each video's details into `videos` and one row per short into `shorts`, hearts included. The video files stay in `storage/jobs`, and the app still reads from there, so this is a second copy (`src/features/library/record.js`).

**Files.** Each finished short, its cover and one picture of the long video are copied to a private storage bucket, `media`, which the app makes by itself (`src/features/library/files.js`). The long video is never uploaded. The copies are removed when the video is deleted or its 24 hours are over; only the long video's picture stays for an expired one. The free plan holds 1 GB, about 190 shorts.

**Videos already in `storage/jobs`** (added before there was sign-in, or before a move to a new project) belong to nobody, so no account sees them. Sign in to the app once, then give them to your account:

```bash
node scripts/give-videos.mjs you@example.com
```

## Plans and limits

The `plans` table holds what each plan costs and allows. Change a number in **Table Editor**, `plans`: the app uses it for the next video, and the pricing page follows within a minute. No code changes.

| Column | What it does |
|---|---|
| `price_usd` | the price shown (nothing is charged yet: there is no payment) |
| `minutes_per_month`, `videos_ever` | how much long video each month, or how many videos in total. Empty: no limit |
| `max_video_minutes` | the longest video accepted (the app itself never takes more than 2 hours) |
| `shorts_per_video`, `shorts_text` | the most shorts one video gives, and what the pricing page says about it |
| `keep_hours` | how long a video and its shorts are kept |
| `watermark` | our logo on the shorts. The picture is `assets/watermark.png` |
| `on_sale` | not read yet; for when payment is added |

To put an account on another plan, change `plan` in its row of `profiles` (`free` is the trial; `team` has no trial or minute limits and is not shown to anyone). The rules are in `src/features/plans/`. A video keeps the limits it started with.

## Google sign-in

At [console.cloud.google.com/auth](https://console.cloud.google.com/auth/overview), in a Google Cloud project of its own:

- **Branding:** app name and the two email fields. **Audience:** External; add test users while it is in Testing.
- **Data Access:** `openid`, `userinfo.email`, `userinfo.profile`.
- **Clients:** a Web application client. Authorized JavaScript origin: the app's address (`http://localhost:3000` for now). Authorized redirect URI: the Callback URL shown on Supabase's Google provider page.

In Supabase, under **Authentication**:

- **Sign In / Providers:** Google on, with that client ID and secret. Email (with password) on, "Confirm email" on, minimum password length 8. "Allow new users to sign up" on.
- **Emails:** Supabase's own sender only reaches the project's team, so a sender of our own (SMTP) is needed before anyone else can sign up with a password.
- **URL Configuration:** `http://localhost:3000/**` in Redirect URLs.

## Still to do

- [ ] **When the domain is bought:** set up **Resend** as the email sender (Authentication, Emails, SMTP settings), so anyone can sign up with a password and reset it.
- [ ] **At the same time:** change the email templates so a link also works when it is opened on another device (today it only signs in the browser that asked for it). This needs a small change in the app too.
- [ ] **At the same time:** add the domain's address wherever `localhost` appears above (the Google client and URL Configuration).
- [ ] **Before real users:** publish the Google app (**Audience**, **Publish app**).
- [ ] **Before real users:** move to the final Supabase account, in Central EU (Frankfurt).
