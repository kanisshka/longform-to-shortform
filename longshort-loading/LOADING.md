# New loading screen: four steps

The approved design replaces the row of small frames shown while a video is processing. Only the loading part changes.

## Files

| File | What to do |
| --- | --- |
| `components/app/Progress.jsx` | Replace the project's file |
| `components/app/progress.css` | New. Put it next to `Progress.jsx` |
| `components/app/StartBox.jsx` | Shows "Starting" on the button and blocks double clicks until the server answers. If the project's file has been changed since it was installed, merge only the `starting` lines instead of replacing it |
| `reference/` | Screenshots of the approved design at laptop and phone width |

## Change in `Dashboard.jsx`

Do not replace this file. While a video is processing, the loader takes the place of the greeting and the link box. So show the section with "Hey there. What are we cutting today?" only when there is no job:

```jsx
{home && !none && !job && ( /* greeting and StartBox, as before */ )}
{home && job && <Progress job={job} onStop={onStop} />}
```

The latest project stays below the loader, as before.

## The `job` prop

```js
{
  percent: 46,              // 0-100, from the real pipeline
  title: 'Video title',     // optional: leave out until it is known
  step: 1,                  // optional: 0 Listening, 1 Finding moments, 2 Cutting shorts, 3 Adding captions
  note: 'Uploading 40%'     // optional: replaces "Working on it" under the current step
}
```

- If the backend knows the stage, pass `step`. Otherwise the step comes from the percent: 0, 30, 72 and 90 are the starts. Change those numbers in `STEPS` if they don't match the real pipeline.
- Never move the percent with a timer. The turning ring already shows that work is going on when the percent stands still.
- For file uploads, show the loader as soon as the upload starts, with `step: 0` and a `note` with the real upload progress.
- If processing fails, set `job` to `null` and tell the person what went wrong. Never leave the loader running.
- When someone reloads the page or comes back later, load the running job again, so the loader is still there.

## Check

- [ ] Pressing "Find clips" shows "Starting", then the loader
- [ ] The greeting and link box are gone while a video is processing, and return afterwards
- [ ] Steps, percent and ticks follow a real video from start to finish
- [ ] Reloading in the middle of processing still shows the loader
- [ ] A failed video removes the loader and shows a message
- [ ] It matches `reference/` at laptop and phone width
