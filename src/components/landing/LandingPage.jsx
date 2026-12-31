'use client';
import './landing.css';
import HelpButton from '../app/HelpButton';
import Header from './Header';
import Hero from './Hero';
import HowItWorks from './HowItWorks';
import Features from './Features';
import CaptionStyles from './CaptionStyles';
import Pricing from './Pricing';
import Faq from './Faq';
import ClosingBanner from './ClosingBanner';
import Footer from './Footer';
import { MotionProvider } from './useMotion';

// actions connects the page to the app. All are optional:
//   onLink(url), onUpload(file), onChoosePlan(name), loginHref
// `plans` are the ones to show in Pricing (features/plans).
export default function LandingPage({ plans, actions = {} }) {
  return (
    <MotionProvider>
      <div id="top" className="ls">
        <Header actions={actions} />
        <main>
          <Hero actions={actions} />
          <HowItWorks />
          <Features />
          <CaptionStyles />
          <Pricing plans={plans} actions={actions} />
          <Faq />
          <ClosingBanner actions={actions} />
          <Footer />
        </main>
        <HelpButton />
      </div>
    </MotionProvider>
  );
}
