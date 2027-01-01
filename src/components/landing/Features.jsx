'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import { hookPresetOf } from '@/features/hook-overlay/hookStylePresets';
import { paintTextBlock } from '@/features/text-overlay/paintTextBlock';
import { hookBlock } from '@/features/text-overlay/textBlocks';
import { canvasLook, captionCss, captionStyle, spoken } from './captionLook';
import { CUTS, HOOKS, PICKS, REEL_FRAMES, SHEET, SPEECH, TITLE } from './content';
import { useMotion } from './useMotion';

const CROP = 31.64; // width of a 9:16 frame inside a 16:9 one, in percent

function Reframe() {
  const { beat } = useMotion();
  const [held, setHeld] = useState(null);
  const offset = useRef(0);
  const left = held === null ? [27.5, 58.5][Math.floor(beat / 7) % 2] : held;
  const cropLeft = left + '%',
    outLeft = -((left / CROP) * 100) + '%';
  const glide = held === null ? 'left .8s cubic-bezier(.3,0,.1,1)' : 'none';
  const at = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - b.left) / b.width) * 100;
  };
  const clamp = (v) => Math.max(0, Math.min(100 - CROP, v));
  const cropGrab = (e) => {
    if (e.button) return;
    const x = at(e);
    offset.current = x > left && x < left + CROP ? x - left : CROP / 2;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(clamp(x - offset.current));
  };
  const cropDrag = (e) => {
    if (held !== null) setHeld(clamp(at(e) - offset.current));
  };
  const cropDrop = () => setHeld(null);

  return (
    <>
      <div style={{ marginTop: 'clamp(32px, 4vw, 60px)', display: 'flex', gap: 'clamp(8px, 1.4vw, 20px)' }}>
        <div
          className="crop"
          onPointerDown={cropGrab}
          onPointerMove={cropDrag}
          onPointerUp={cropDrop}
          onPointerCancel={cropDrop}
          style={{
            flex: '1.7778 1 0',
            minWidth: '0',
            position: 'relative',
            aspectRatio: '16 / 9',
            borderRadius: '8px',
            overflow: 'hidden',
            cursor: 'grab',
            touchAction: 'pan-y',
            userSelect: 'none',
          }}
        >
          <img
            src="/clipscaler/wide-table.webp"
            alt="Four people working around a table, filmed wide"
            draggable="false"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              top: '0',
              bottom: '0',
              left: cropLeft,
              width: '31.64%',
              boxSizing: 'border-box',
              border: '2px solid #fff',
              borderRadius: '8px',
              boxShadow: '0 0 0 2000px rgba(14,14,16,.62)',
              transition: glide,
            }}
          />
        </div>
        <div
          aria-hidden="true"
          style={{
            flex: '.5625 1 0',
            minWidth: '0',
            position: 'relative',
            aspectRatio: '9 / 16',
            borderRadius: '12px',
            overflow: 'hidden',
          }}
        >
          <img
            src="/clipscaler/wide-table.webp"
            alt=""
            draggable="false"
            style={{
              position: 'absolute',
              top: '0',
              left: outLeft,
              width: '316.05%',
              maxWidth: 'none',
              height: '100%',
              objectFit: 'cover',
              transition: glide,
            }}
          />
        </div>
      </div>
      <div style={{ marginTop: '20px', display: 'flex', flexWrap: 'wrap', gap: '4px 40px', alignItems: 'baseline' }}>
        <h3>Follows the speaker in 9:16</h3>
        <p style={{ color: '#b9b9bf' }}>Drag the frame to try it. Let go and it takes over again.</p>
      </div>
    </>
  );
}

function Moments() {
  const cells = SHEET.map((a, i) => ({
    cls: PICKS.includes(i) ? 'cell pick' : 'cell',
    img: `url(${REEL_FRAMES})`,
    pos: `${(a % 4) * 33.3333}% ${Math.floor(a / 4) * 50}%`,
  }));

  return (
    <div
      style={{
        marginTop: 'clamp(64px, 7.4vw, 112px)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '28px clamp(28px, 5vw, 76px)',
        alignItems: 'flex-end',
      }}
    >
      <div
        className="cells"
        aria-hidden="true"
        style={{
          flex: '999 1 min(100%, 620px)',
          minWidth: '0',
          display: 'grid',
          gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
          gap: '6px',
        }}
      >
        {cells.map((c, i) => (
          <div key={i} className={c.cls} style={{ backgroundImage: c.img, backgroundPosition: c.pos }} />
        ))}
      </div>
      <div style={{ flex: '1 1 300px' }}>
        <h3>Moments, not random cuts</h3>
        <p style={{ marginTop: '8px', color: '#b9b9bf' }}>
          Most of a long video is setup. We keep the parts people would stop for.
        </p>
      </div>
    </div>
  );
}

function Fillers() {
  const [gone, setGone] = useState({});
  const all = CUTS.every((i) => gone[i]);
  const seconds = CUTS.reduce((n, i) => n + (gone[i] ? SPEECH[i][1] : 0), 0);
  const saved = seconds ? seconds.toFixed(1) + ' seconds shorter' : 'Tap a crossed-out word to cut it';
  const cutAll = () => setGone(all ? {} : Object.fromEntries(CUTS.map((i) => [i, true])));
  const cutLabel = all ? 'Put them back' : 'Cut them all';
  const speech = SPEECH.map((x, i) => ({
    t: x[0],
    keep: !x[1],
    um: !!x[1] && !gone[i],
    label: 'Cut ' + x[0],
    cut: () => setGone((g) => ({ ...g, [i]: true })),
  }));

  return (
    <div
      style={{
        marginTop: 'clamp(64px, 7.4vw, 112px)',
        padding: 'clamp(32px, 4vw, 56px) 0',
        borderTop: '1px solid #2a2a2f',
        borderBottom: '1px solid #2a2a2f',
      }}
    >
      <p
        style={{
          fontSize: 'clamp(27px, 3.7vw, 54px)',
          lineHeight: '1.28',
          letterSpacing: '-.028em',
          fontWeight: '400',
          maxWidth: '22em',
        }}
      >
        {speech.map((w, i) => (
          <Fragment key={i}>
            {w.keep && (
              <>
                <span>{w.t} </span>
              </>
            )}
            {w.um && (
              <>
                <button type="button" className="um" onClick={w.cut} aria-label={w.label}>
                  {w.t}
                </button>
                <span> </span>
              </>
            )}
          </Fragment>
        ))}
      </p>
      <div style={{ marginTop: '28px', display: 'flex', flexWrap: 'wrap', gap: '4px 40px', alignItems: 'center' }}>
        <h3>No ums, no dead air</h3>
        <p aria-live="polite" style={{ color: '#b9b9bf' }}>
          {saved}
        </p>
        <button type="button" className="link" onClick={cutAll} style={{ marginLeft: 'auto' }}>
          {cutLabel}
        </button>
      </div>
    </div>
  );
}

const KARAOKE = captionStyle('karaoke');

// The headline on the example short, laid out and painted by the code that does it on a real cover, so it is a real style.
function Headline({ text, style }) {
  const ref = useRef(null);
  useEffect(() => {
    let stopped = false;
    const look = canvasLook(hookPresetOf(style));
    const draw = () => {
      if (stopped) return;
      const { width, height } = ref.current;
      const ctx = ref.current.getContext('2d');
      const block = hookBlock({ ctx, text, hookLine: look, width, height, maxHeight: 0.19 * height }); // the room above the head
      ctx.clearRect(0, 0, width, height);
      paintTextBlock(ctx, { ...block, y: 0.025 * height + block.blockHeight / 2 });
    };
    document.fonts.load(look.font.canvas(100), 'Aa').then(draw, draw);
    return () => {
      stopped = true;
    };
  }, [text, style]);
  return <canvas ref={ref} width={720} height={1280} role="img" aria-label={text} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}

function HooksAndTitles() {
  const { beat } = useMotion();
  const [picked, setPicked] = useState(0);
  const hook = HOOKS[picked];
  const hooks = HOOKS.map(({ text }, i) => ({
    t: text,
    on: i === picked,
    pick: () => setPicked(i),
    ring: i === picked ? '5px solid #fff' : '1.5px solid #8a8a92',
  }));
  const trioCap = spoken('the first year is mostly quiet', KARAOKE, beat);

  return (
    <div className="trio" style={{ marginTop: 'clamp(64px, 7.4vw, 112px)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '28px' }}>
        <div>
          <h3>Three hooks to choose from</h3>
          <p style={{ marginTop: '8px', color: '#b9b9bf' }}>Pick the opening line. It goes on the short straight away.</p>
        </div>
        <div role="group" aria-label="Choose a hook" style={{ borderBottom: '1px solid #2a2a2f' }}>
          {hooks.map((h, i) => (
            <button
              key={i}
              type="button"
              className="mom"
              onClick={h.pick}
              aria-pressed={h.on}
              style={{ minHeight: '84px', fontSize: '20px', lineHeight: '1.25', letterSpacing: '-.01em' }}
            >
              <span
                aria-hidden="true"
                style={{
                  flex: 'none',
                  width: '16px',
                  height: '16px',
                  boxSizing: 'border-box',
                  borderRadius: '50%',
                  border: h.ring,
                }}
              />
              {h.t}
            </button>
          ))}
        </div>
      </div>
      <div
        className="mid"
        style={{
          position: 'relative',
          aspectRatio: '9 / 16',
          borderRadius: '18px',
          overflow: 'hidden',
          containerType: 'inline-size',
          background: '#1a1a1d',
        }}
      >
        <img
          src="/clipscaler/short-beanie.webp"
          alt="A man in a yellow beanie thinking, shown as a vertical short"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        <Headline {...hook} />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '7%',
            right: '7%',
            top: '68%',
            textAlign: 'center',
            fontSize: '10.4cqw',
            lineHeight: '1.18',
            ...captionCss(KARAOKE),
          }}
        >
          {trioCap.map((w, i) => (
            <Fragment key={i}>
              <span style={w.style}>{w.t}</span>{' '}
            </Fragment>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '36px' }}>
        <div>
          <h3>A title for every clip</h3>
          <p
            style={{
              marginTop: '20px',
              fontSize: 'clamp(22px, 2vw, 28px)',
              lineHeight: '1.25',
              letterSpacing: '-.02em',
            }}
          >
            {TITLE}
          </p>
        </div>
        <div style={{ borderTop: '1px solid #2a2a2f', paddingTop: '36px' }}>
          <h3>Captions on every word</h3>
          <p style={{ marginTop: '8px', color: '#b9b9bf' }}>Timed to the voice, so each word lights up as it is said.</p>
        </div>
      </div>
    </div>
  );
}

export default function Features() {
  return (
    <section id="features" className="wrap sec">
      <h2 className="h2" style={{ maxWidth: '11em' }}>
        Everything a clip needs before you post it
      </h2>
      <Reframe />
      <Moments />
      <Fillers />
      <HooksAndTitles />
    </section>
  );
}
