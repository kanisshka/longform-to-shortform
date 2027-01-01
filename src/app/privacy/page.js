import { HELP_EMAIL } from "@/components/app/contact";
import TextPage from "@/components/app/TextPage";
import { pricingPlans } from "@/features/plans/account";
import { keptFor } from "@/features/plans/planRules";

export const metadata = { title: "Privacy Policy — Clipscaler" };

// How long videos are kept comes from the plans table, so this page stays true when a plan is changed.
export const revalidate = 60;

// A first draft, written from what the app does. Change it when the app changes what it keeps, sends or deletes.
export default async function PrivacyPage() {
  const plans = await pricingPlans();
  const email = <a href={`mailto:${HELP_EMAIL}`}>{HELP_EMAIL}</a>;

  return (
    <TextPage title="Privacy Policy" updated="1 January 2027">
      <p>Clipscaler (clipscaler.com) turns a long video into short vertical videos. This page says what we keep, who else handles it, and when it is deleted.</p>

      <h2>What we collect</h2>
      <ul>
        <li>Your account: your email address. If you sign in with Google, also your name and the address of your profile picture. If you sign up with a password, our sign-in provider stores it scrambled, and we can’t read it.</li>
        <li>Your videos: the files you upload, or the video at a link you paste, and the link itself.</li>
        <li>What we make from them: the transcript, the shorts, captions, titles, hooks and scores, and your changes and favorites.</li>
        <li>How much you use: the minutes of video you have processed, and your plan.</li>
      </ul>
      <p>The services we use also keep basic technical logs, such as your IP address and the time of a request.</p>

      <h2>What we use it for</h2>
      <p>To make your shorts and show them to you, to keep you signed in, to apply your plan’s limits, and to help you when you write to us. We don’t sell your information and we don’t show ads.</p>

      <h2>Who else handles it</h2>
      <ul>
        <li>Supabase keeps accounts, our database, and copies of your finished shorts and their cover pictures.</li>
        <li>Groq turns speech into text and helps choose moments and write titles and hooks. We send it the sound of your video and text from the transcript. We don’t send it the picture.</li>
        <li>Google, if you choose to sign in with Google.</li>
        <li>The website of a link you paste, such as YouTube or Google Drive. We download the video from it.</li>
      </ul>
      <p>These companies may process your information in countries other than yours.</p>

      <h2>How long we keep your videos</h2>
      <p>The long video, its sound and its transcript stay on the server that makes your shorts. Finished shorts are also copied to Supabase, to a private area that only our app can open. The time we keep them is counted from when you added the video:</p>
      <ul>
        {plans.map((plan) => (
          <li key={plan.id}>
            {plan.name}: {keptFor(plan.keepHours)}
          </li>
        ))}
      </ul>
      <p>After that we delete the video, its sound, its transcript and its shorts. We currently keep one small picture of the long video, and the written details (names, links, dates, titles, captions and scores), until you ask us to delete them.</p>
      <p>When you delete a video yourself, its files and pictures are removed. The written details stay, marked as deleted, until you ask us to delete them too.</p>

      <h2>Cookies and your browser</h2>
      <p>We use cookies only to keep you signed in. If you paste a link on the home page before signing in, your browser remembers it until you reach your dashboard. We use no advertising or tracking cookies.</p>

      <h2>Your choices</h2>
      <p>You can delete your videos at any time. To see, correct or delete your account and everything linked to it, email {email}.</p>

      <h2>Children</h2>
      <p>Clipscaler is for people aged 18 or older.</p>

      <h2>Changes and questions</h2>
      <p>If this page changes, we will change the date at the top. Questions go to {email}.</p>
    </TextPage>
  );
}
