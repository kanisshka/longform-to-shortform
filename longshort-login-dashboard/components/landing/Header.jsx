export default function Header({ actions }) {
  return (
    <header
      className="wrap"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0 40px',
        paddingTop: '12px',
        paddingBottom: '12px',
      }}
    >
      <a
        href="#top"
        aria-label="longshort home"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          minHeight: '48px',
          color: '#fff',
          fontFamily: 'Archivo, sans-serif',
          fontWeight: '700',
          fontSize: '22px',
        }}
      >
        <svg width="31" height="23" viewBox="0 0 34 25" aria-hidden="true">
          <rect x="1.1" y="4.9" width="24" height="16.4" rx="4" fill="none" stroke="#f4f3ef" strokeWidth="2.2" />
          <rect x="20.6" y="0" width="13.4" height="25" rx="2.8" fill="#ec7652" />
        </svg>
        <span>
          <span style={{ fontStretch: '125%' }}>long</span>
          <span style={{ fontStretch: '62%' }}>short</span>
        </span>
      </a>
      <nav className="menu" aria-label="Main" style={{ display: 'flex', flexWrap: 'wrap', gap: '0 26px', fontSize: '15px' }}>
        <a href="#how" style={{ padding: '11px 0' }}>
          How it works
        </a>
        <a href="#features" style={{ padding: '11px 0' }}>
          Features
        </a>
        <a href="#captions" style={{ padding: '11px 0' }}>
          Captions
        </a>
        <a href="#pricing" style={{ padding: '11px 0' }}>
          Pricing
        </a>
        <a href="#faq" style={{ padding: '11px 0' }}>
          FAQs
        </a>
      </nav>
      <a href={actions.loginHref ?? '#top'} style={{ marginLeft: 'auto', padding: '11px 0', fontSize: '15px', color: '#fff' }}>
        Log in
      </a>
    </header>
  );
}
