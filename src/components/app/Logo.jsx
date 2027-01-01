import LogoMark from '../LogoMark';

// The logo mark, then the product's name.
export default function Logo({ height = 26, word = true }) {
  return (
    <>
      <LogoMark height={height} />
      {word && <span style={{ fontFamily: 'Archivo, sans-serif', fontWeight: 800, letterSpacing: '-0.01em' }}>Clipscaler</span>}
    </>
  );
}
