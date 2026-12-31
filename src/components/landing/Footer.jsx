import Link from 'next/link';
import { HELP_EMAIL } from '../app/contact';

export default function Footer() {
  return (
    <footer
      className="wrap"
      style={{
        paddingTop: '64px',
        paddingBottom: '48px',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '36px clamp(40px, 6vw, 96px)',
        fontSize: '15px',
      }}
    >
      <div style={{ flex: '1 1 280px', color: '#b9b9bf' }}>
        <p style={{ color: '#fff', fontFamily: 'Archivo, sans-serif', fontWeight: '700', fontSize: '22px' }}>
          <span style={{ fontStretch: '125%' }}>long</span>
          <span style={{ fontStretch: '62%' }}>short</span>
        </p>
        <p style={{ marginTop: '8px', maxWidth: '21em' }}>
          Turns long videos into captioned shorts for TikTok, Reels and Shorts.
        </p>
        <p style={{ marginTop: '22px' }}>© 2026 longshort</p>
      </div>
      <nav aria-label="Product" style={{ display: 'grid', alignContent: 'start' }}>
        <a href="#how" style={{ padding: '9px 0' }}>
          How it works
        </a>
        <a href="#features" style={{ padding: '9px 0' }}>
          Features
        </a>
        <a href="#captions" style={{ padding: '9px 0' }}>
          Caption styles
        </a>
        <a href="#pricing" style={{ padding: '9px 0' }}>
          Pricing
        </a>
      </nav>
      <nav aria-label="Company" style={{ display: 'grid', alignContent: 'start' }}>
        <Link href="/about" style={{ padding: '9px 0' }}>
          About
        </Link>
        <a href={`mailto:${HELP_EMAIL}`} style={{ padding: '9px 0' }}>
          Contact
        </a>
      </nav>
      <nav aria-label="Legal" style={{ display: 'grid', alignContent: 'start' }}>
        <Link href="/privacy" style={{ padding: '9px 0' }}>
          Privacy
        </Link>
        <Link href="/terms" style={{ padding: '9px 0' }}>
          Terms
        </Link>
      </nav>
    </footer>
  );
}
