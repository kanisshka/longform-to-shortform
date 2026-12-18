import LandingHeader from "@/components/landing/LandingHeader";
import Hero from "@/components/landing/Hero";
import HowItWorks from "@/components/landing/HowItWorks";
import ScoreSection from "@/components/landing/ScoreSection";
import Features from "@/components/landing/Features";
import CaptionStyles from "@/components/landing/CaptionStyles";
import Testimonials from "@/components/landing/Testimonials";
import Pricing from "@/components/landing/Pricing";
import Faq from "@/components/landing/Faq";
import FinalCta from "@/components/landing/FinalCta";
import LandingFooter from "@/components/landing/LandingFooter";
import { landingFontClasses } from "@/components/landing/landingFonts";
import styles from "@/components/landing/Landing.module.css";

export const metadata = {
  title: "longshort.xyz — long videos to shorts",
  description: "Paste a long video and get captioned, scored shorts for TikTok, Reels and YouTube Shorts.",
};

export default function LandingPage() {
  return (
    <div id="top" className={`${styles.landing} ${landingFontClasses}`}>
      <LandingHeader />
      <main>
        <Hero />
        <HowItWorks />
        <ScoreSection />
        <Features />
        <CaptionStyles />
        <Testimonials />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
