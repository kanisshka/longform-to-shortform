// The Clipscaler logo mark: three rising bars with a play button cut out of them. The one drawing of it for every page;
// app/icon.svg (the tab icon) holds the same shape.
const SHAPE =
  "M256 441.6a32 32 0 0 1 32-32h85.33a32 32 0 0 1 32 32v9.2H395a22.4 22.4 0 0 0-22.6 22.4v241.8a22.4 22.4 0 0 0 22.6 22.4h10.33v49.8a32 32 0 0 1-32 32H288a32 32 0 0 1-32-32z" +
  "M437.33 339.2a32 32 0 0 1 32-32h85.34a32 32 0 0 1 32 32v198.1L437.33 461.7z" +
  "M437.33 726.3l149.34-75.5v136.4a32 32 0 0 1-32 32h-85.34a32 32 0 0 1-32-32z" +
  "M618.67 236.8a32 32 0 0 1 32-32H736a32 32 0 0 1 32 32v550.4a32 32 0 0 1-32 32h-85.33a32 32 0 0 1-32-32V641L672 613.8a21.8 21.8 0 0 0 0-39.4L618.67 547z";

export default function LogoMark({ height = 26 }) {
  return (
    <svg width={(height * 5) / 6} height={height} viewBox="256 204.8 512 614.4" fill="#f15a29" aria-hidden="true" style={{ flex: "none" }}>
      <path d={SHAPE} />
    </svg>
  );
}
