import { FAQS as faqs } from './content';

export default function Faq() {
  return (
    <section id="faq" className="wrap sec faq">
      <h2 className="h2">FAQs</h2>
      <div style={{ borderBottom: '1px solid #2a2a2f' }}>
        {faqs.map((q, i) => (
          <details key={i} style={{ borderTop: '1px solid #2a2a2f' }}>
            <summary
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '20px',
                minHeight: '72px',
                fontSize: '20px',
                letterSpacing: '-.012em',
              }}
            >
              {q.q}
              <svg
                className="plus"
                width="18"
                height="18"
                viewBox="0 0 18 18"
                aria-hidden="true"
                style={{ flex: 'none', transition: 'transform .2s' }}
              >
                <path d="M9 2v14M2 9h14" stroke="#f4f3ef" strokeWidth="1.6" />
              </svg>
            </summary>
            <p style={{ padding: '0 48px 26px 0', color: '#c6c6cb', maxWidth: '38em' }}>{q.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
