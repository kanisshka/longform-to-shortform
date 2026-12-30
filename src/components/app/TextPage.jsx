import Link from 'next/link';
import './app.css';
import Logo from './Logo';

const PAGES = [
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];

// A page of plain text (About, Privacy, Terms): the logo, the title, the text, and the way to the others.
export default function TextPage({ title, updated, children }) {
  return (
    <div className="ls-dash plain">
      <Link href="/" aria-label="longshort home" className="brand" style={{ alignSelf: 'flex-start', gap: '12px', fontSize: '23px' }}>
        <Logo width={32} xyz />
      </Link>
      <main className="doc">
        <h1 className="title">{title}</h1>
        {updated && (
          <p className="sub" style={{ marginTop: '8px' }}>
            Last updated {updated}
          </p>
        )}
        {children}
        <nav aria-label="Pages">
          <Link href="/" className="link">
            Back to the home page
          </Link>
          {PAGES.filter((page) => !title.startsWith(page.label)).map((page) => (
            <Link key={page.href} href={page.href} className="link">
              {page.label}
            </Link>
          ))}
        </nav>
      </main>
    </div>
  );
}
