"use client";

import { useRouter } from "next/navigation";
import { savePendingVideo } from "@/features/add-video/pendingVideo";
import { rememberPlan } from "@/features/plans/myPlan";
import { checkVideoLink } from "@/features/video-link/linkRules";
import LandingPage from "./LandingPage";

/*
  Connects the landing page's buttons to the app. Nothing is processed here: the choice is remembered, the visitor goes to the
  login page, and after signing in the dashboard starts the video and shows every step (see pendingVideo.js).
*/
export default function HomePage({ plans }) {
  const router = useRouter();

  const actions = {
    // Returns a message when the link can't be used; the link box shows it.
    onLink(url) {
      const checked = checkVideoLink(url);
      if (checked.error) return checked.error;
      savePendingVideo({ kind: "link", url: checked.url });
      router.push("/login");
    },
    // The dashboard checks the file (type and size) and uploads it.
    onUpload(file) {
      savePendingVideo({ kind: "file", file });
      router.push("/login");
    },
    // There is no payment yet, so every plan starts at the login page. While testing, the picked one is then switched on.
    onChoosePlan(name) {
      rememberPlan(name);
      router.push("/login");
    },
    loginHref: "/login",
  };

  return <LandingPage plans={plans} actions={actions} />;
}
