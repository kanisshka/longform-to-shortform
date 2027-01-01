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
        <svg width="30" height="18" viewBox="0 0 30 18" aria-hidden="true">
          <rect x="1" y="3" width="28" height="12" rx="3" fill="none" stroke="#fff" strokeWidth="2" />
          <rect x="17" y="0" width="10" height="18" rx="2" fill="#ff6a4d" />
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
