import LinkBox from './LinkBox';

export default function ClosingBanner({ actions }) {
  return (
    <section className="wrap sec">
      <div
        className="end"
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: '14px',
          background: '#0a6897',
          minHeight: 'clamp(420px, 40vw, 560px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <img
          src="/clipscaler/closing.webp"
          alt="Someone laughing with their hood up against a blue wall"
          className="laugh"
          style={{
            position: 'absolute',
            right: '0',
            bottom: '0',
            width: 'min(62%, 560px)',
            height: '100%',
            objectFit: 'cover',
            objectPosition: '50% 78%',
            WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 34%)',
            maskImage: 'linear-gradient(90deg, transparent, #000 34%)',
          }}
        />
        <div
          style={{
            position: 'relative',
            boxSizing: 'border-box',
            width: 'min(100%, 680px)',
            padding: 'clamp(28px, 4.6vw, 68px)',
          }}
        >
          <h2 style={{ fontSize: 'clamp(36px, 4.9vw, 70px)', lineHeight: '1', maxWidth: '8em' }}>
            Turn your next video into shorts
          </h2>
          <LinkBox
            id="link2"
            onLink={actions.onLink}
            style={{
              marginTop: '32px',
              display: 'flex',
              gap: '6px',
              padding: '6px',
              borderRadius: '14px',
              background: '#0e0e10',
            }}
          />
        </div>
      </div>
    </section>
  );
}
