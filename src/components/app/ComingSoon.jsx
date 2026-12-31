import Link from 'next/link';
import './app.css';
import Logo from './Logo';

// A page the design links to that is not written yet.
export default function ComingSoon({ title, back = '/', backLabel = 'Back to the home page' }) {
  return (
    <div className="ls-dash soon">
      <Link href="/" aria-label="longshort home" className="brand" style={{ alignSelf: 'flex-start', gap: '12px', fontSize: '23px' }}>
        <Logo width={32} xyz />
      </Link>
      <main>
        <h1 className="title">{title}</h1>
        <p className="lead" style={{ marginTop: '12px' }}>
          Coming soon.
        </p>
        <p style={{ marginTop: '24px' }}>
          <Link href={back} className="link">
            {backLabel}
          </Link>
        </p>
      </main>
    </div>
  );
}
