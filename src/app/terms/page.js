import Link from "next/link";
import { HELP_EMAIL } from "@/components/app/contact";
import TextPage from "@/components/app/TextPage";

export const metadata = { title: "Terms — Clipscaler" };

// A first draft. Plan numbers are not repeated here: the pricing section shows them from the plans table.
export default function TermsPage() {
  const email = <a href={`mailto:${HELP_EMAIL}`}>{HELP_EMAIL}</a>;

  return (
    <TextPage title="Terms" updated="1 January 2027">
      <p>These are the rules for using Clipscaler (clipscaler.com). By using it, you agree to them.</p>

      <h2>What Clipscaler does</h2>
      <p>It takes a long video you add and makes short vertical videos from it, with captions and titles.</p>

      <h2>Your account</h2>
      <p>You must be 18 or older. Keep your sign-in details to yourself; you are responsible for what happens in your account. The free trial is one per person, so please don’t make extra accounts to get more.</p>

      <h2>Your videos</h2>
      <p>Your videos, and the shorts made from them, stay yours. Only add videos you own or have permission to use, including videos from a link, and follow the rules of the site a link comes from. You let us store, copy and process your videos only to provide the service to you.</p>

      <h2>What is not allowed</h2>
      <ul>
        <li>Videos that are illegal or break someone else’s rights.</li>
        <li>Sexual content involving children, and content that threatens or harasses people.</li>
        <li>Trying to get into other people’s accounts or videos, or to disrupt the service.</li>
        <li>Trying to get around the limits of your plan.</li>
      </ul>

      <h2>Check before you post</h2>
      <p>Captions, titles, hooks and scores are made by software and can be wrong. Watch a short before you publish it. A score is our estimate and does not promise views.</p>

      <h2>Plans and limits</h2>
      <p>
        Each plan has limits on video length, minutes, the number of shorts and how long they are kept. Our <Link href="/#pricing">pricing</Link> shows them. Trial shorts carry our logo; please don’t remove or hide it. Files are
        deleted when your plan’s time ends, so download the shorts you want to keep.
      </p>
      <p>Paid plans are not on sale yet. Before they are, we will add how payment, renewal and refunds work.</p>

      <h2>The service</h2>
      <p>We try to keep Clipscaler working, but it can be slow, stop or change, and it is offered as it is. As far as the law allows, we are not responsible for losses that come from using it, such as lost files, views or income.</p>

      <h2>Ending</h2>
      <p>You can stop using Clipscaler whenever you like and ask us to delete your account. We may suspend or close an account that breaks these terms.</p>

      <h2>Changes and questions</h2>
      <p>If these terms change, we will change the date at the top. Questions go to {email}. See also our <Link href="/privacy">Privacy Policy</Link>.</p>
    </TextPage>
  );
}
