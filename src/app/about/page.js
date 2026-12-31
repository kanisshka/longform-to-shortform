import { HELP_EMAIL } from "@/components/app/contact";
import TextPage from "@/components/app/TextPage";

export const metadata = { title: "About — longshort.xyz" };

export default function AboutPage() {
  return (
    <TextPage title="About">
      <p>longshort turns long videos, such as interviews, podcasts and lessons, into short vertical videos for TikTok, Reels and YouTube Shorts. It works with English videos.</p>

      <h2>What you get</h2>
      <ul>
        <li>Moments picked from your video, 15 to 60 seconds long.</li>
        <li>A vertical picture that follows the speaker.</li>
        <li>Captions, and three hook lines for every short.</li>
        <li>A score for each short, and why it was picked.</li>
      </ul>

      <h2>Write to us</h2>
      <p>
        <a href={`mailto:${HELP_EMAIL}`}>{HELP_EMAIL}</a>
      </p>
    </TextPage>
  );
}
