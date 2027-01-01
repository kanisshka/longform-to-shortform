// The longshort mark. The .xyz part shows only where the page asks for it.
export default function Logo({ width = 31, word = true, xyz = false }) {
  return (
    <>
      <svg width={width} height={Math.round((width * 25) / 34)} viewBox="0 0 34 25" aria-hidden="true" style={{ flex: 'none' }}>
        <rect x="1.1" y="4.9" width="24" height="16.4" rx="4" fill="none" stroke="#f4f3ef" strokeWidth="2.2" />
        <rect x="20.6" y="0" width="13.4" height="25" rx="2.8" fill="#ec7652" />
      </svg>
      {word && (
        <span style={{ fontFamily: 'Archivo, sans-serif', fontWeight: 700 }}>
          <span style={{ fontStretch: '125%' }}>long</span>
          <span style={{ fontStretch: '62%' }}>short</span>
          {xyz && <span style={{ fontWeight: 400, color: '#a3a3aa' }}>.xyz</span>}
        </span>
      )}
    </>
  );
}
