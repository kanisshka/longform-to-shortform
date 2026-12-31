'use client';
import { Fragment, useState } from 'react';
import { SHORT, STYLES } from './content';
import { captionBoxCss, captionCss, captionStyle, spoken } from './captionLook';
import { useMotion } from './useMotion';

export default function CaptionStyles() {
  const { beat } = useMotion();
  const [picked, setPicked] = useState(1);
  const styles = STYLES.map((c, i) => {
    const preset = captionStyle(c.id);
    return { ...c, preset, src: SHORT[c.f], on: i === picked, pick: () => setPicked(i), words: spoken(c.text, preset, beat) };
  });

  return (
    <section id="captions" className="wrap sec">
      <h2 className="h2" style={{ maxWidth: '11em' }}>
        Caption styles, burned in word by word
      </h2>
      <div className="caps" role="group" aria-label="Caption styles" style={{ marginTop: 'clamp(32px, 4vw, 60px)' }}>
        {styles.map((c, i) => (
          <button key={i} type="button" className="cap" onClick={c.pick} onPointerEnter={c.pick} aria-pressed={c.on}>
            <span
              style={{
                display: 'block',
                position: 'relative',
                height: 'clamp(400px, 38vw, 540px)',
                borderRadius: '12px',
                overflow: 'hidden',
                containerType: 'inline-size',
                background: '#1a1a1d',
              }}
            >
              <img
                src={c.src}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: c.pos, display: 'block' }}
              />
              <span
                style={{
                  position: 'absolute',
                  left: '4%',
                  right: '4%',
                  bottom: '13%',
                  textAlign: 'center',
                  fontSize: c.size,
                  lineHeight: c.preset.box ? '1.6' : '1.2', // a boxed line keeps clear of the next one's box
                  ...captionCss(c.preset),
                }}
              >
                <span style={captionBoxCss(c.preset)}>
                  {c.words.map((w, i) => (
                    <Fragment key={i}>
                      {i > 0 && ' '}
                      <span style={w.style}>{w.t}</span>
                    </Fragment>
                  ))}
                </span>
              </span>
            </span>
            <span style={{ display: 'block', marginTop: '16px', fontSize: '19px', fontWeight: '500', letterSpacing: '-.01em' }}>
              {c.preset.name}
            </span>
            <span style={{ display: 'block', marginTop: '2px', fontSize: '15px', lineHeight: '1.4', color: '#b9b9bf' }}>
              {c.preset.bestFor}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
