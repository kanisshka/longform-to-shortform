'use client';
import { useState } from 'react';
import Progress from './Progress';
import { ShortCard, WideShot } from './Shorts';
import { FirstStartBox } from './StartBox';
import { litWords } from './format';
import { EXAMPLE } from './sample';
import { useBeat } from './useBeat';

// Shown while the person has no videos. returning: they had some before. adding: a video on its way to the server.
export default function FirstVisit({ returning, freeLeft, adding, notice, onLink, onUpload, onUndo }) {
  const beat = useBeat();
  const [picked, setPicked] = useState(null); // null: the example plays by itself
  const n = picked ?? Math.floor(beat / 8) % EXAMPLE.shorts.length;
  const now = EXAMPLE.shorts[n];
  const line = returning
    ? 'Your page is clear. Add a long video to start again.'
    : freeLeft > 0
      ? `You have ${freeLeft} free ${freeLeft === 1 ? 'video' : 'videos'} this month.`
      : null;

  return (
    <>
      <section>
        <h1 className="title">{returning ? 'Hey there. What are we cutting today?' : 'Welcome. Let’s cut your first video.'}</h1>
        {line && (
          <p className="lead" style={{ marginTop: '12px' }}>
            {line}
          </p>
        )}
        <FirstStartBox busy={!!adding} notice={notice} onLink={onLink} onUpload={onUpload} />
        {adding && <Progress job={adding} />}
        {onUndo && (
          <button type="button" className="link" onClick={onUndo} style={{ marginTop: '8px', fontSize: '15px' }}>
            Bring back the deleted video
          </button>
        )}
      </section>
      <section className="block">
        <h2 className="head">What you’ll get back</h2>
        <p className="sub" style={{ marginTop: '4px' }}>
          An example. One long video goes in, and the best moments come out as captioned shorts.
        </p>
        <div className="row">
          <WideShot
            src={now.frame}
            alt={now.alt}
            at={now.start}
            duration={EXAMPLE.duration}
            shorts={EXAMPLE.shorts}
            pickedId={now.id}
          />
          {EXAMPLE.shorts.map((x, i) => {
            const on = i === n;
            return (
              <ShortCard
                key={x.id}
                src={x.image}
                label={'Example short: ' + x.caption}
                on={on}
                onPick={() => setPicked(i)}
                words={litWords(x.caption, on ? beat % 8 : -1)}
                flat
                picStyle={{ filter: on ? 'none' : 'grayscale(1) brightness(.45)', transition: 'filter .6s' }}
                wordsStyle={{ opacity: on ? 1 : 0, transition: 'opacity .4s' }}
              />
            );
          })}
        </div>
      </section>
    </>
  );
}
