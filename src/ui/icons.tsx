// Brand elements and icons, taken from the design prototype. 16px, 1.25px stroke, square caps, currentColor.

const ICONS = {
  dashboard: ['M3.43 13.71V8', 'M8 13.71V3.43', 'M12.57 13.71V10.29'],
  receipts: ['M3.43 2.29H12.57V13.71', 'M12.57 13.71H3.43V2.29', 'M6.29 6.86H9.71'],
  lost: ['M2.29 4.57L6.29 8.57L9.14 5.71', 'M9.14 5.71L13.71 11.43', 'M10.29 11.43H13.71V8'],
  payments: ['M2.29 4H13.71V12', 'M13.71 12H2.29V4', 'M2.29 7.43H13.71'],
  folder: ['M2.29 3.43H6.29L8 5.71', 'M8 5.71H13.71V13.71', 'M13.71 13.71H2.29V3.43'],
  shield: ['M2.29 3.43L8 1.71L13.71 3.43', 'M13.71 3.43V8.57L8 14.29', 'M8 14.29L2.29 8.57V3.43'],
  close: ['M3.43 3.43L12.57 12.57', 'M12.57 3.43L3.43 12.57'],
  check: ['M2.29 8.57L6.29 12.57', 'M6.29 12.57L13.71 3.43'],
  chevron: ['M3.43 5.71L8 10.29', 'M8 10.29L12.57 5.71'],
  moon: ['M13.5 9.5A5.75 5.75 0 1 1 6.5 2.5A4.5 4.5 0 0 0 13.5 9.5Z'],
  sun: ['M8 5.25A2.75 2.75 0 1 0 8 10.75A2.75 2.75 0 1 0 8 5.25Z', 'M8 1V2.5', 'M8 13.5V15', 'M1 8H2.5', 'M13.5 8H15', 'M3.05 3.05L4.1 4.1', 'M11.9 11.9L12.95 12.95', 'M3.05 12.95L4.1 11.9', 'M11.9 4.1L12.95 3.05'],
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="ic" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      {ICONS[name].map((d) => (
        <path key={d} d={d} stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
      ))}
    </svg>
  );
}

export function SelectGlyph() {
  return (
    <svg className="glyph" width="12" height="7" viewBox="0 0 12 7" fill="none" aria-hidden="true">
      <path d="M.88.88l5 5 5-5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
    </svg>
  );
}

export function CalendarGlyph() {
  return (
    <svg className="glyph" width="14" height="10" viewBox="0 0 14 10" fill="none" aria-hidden="true">
      <path d="M.63.63h12M.63 4.63h12M.63 8.63h12" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
    </svg>
  );
}

/** Logo: symbol plus wordmark. The workspace dashboard keeps the non-link version. */
export function Logo({ homeLink = false }: { homeLink?: boolean }) {
  const mark = (
    <>
      <svg viewBox="0 0 18 20" aria-hidden="true">
        <path
          fill="currentColor"
          d="M0 3.48C0 1.56 1.56 0 3.48 0c1.92 0 3.48 1.56 3.48 3.48 0 .29-.04.57-.1.84-.06.22-.09.45-.09.68 0 1.38 1.12 2.5 2.5 2.5.69 0 1.31-.28 1.76-.72.63-.62 1.5-1.01 2.45-1.01 1.92 0 3.48 1.56 3.48 3.48s-1.56 3.48-3.48 3.48c-.96 0-1.82-.39-2.45-1.01-.45-.45-1.07-.72-1.76-.72-1.38 0-2.5 1.12-2.5 2.5 0 .24.03.47.09.68.07.27.1.55.1.84 0 1.92-1.56 3.48-3.48 3.48S0 16.95 0 15.02c0-1.59 1.06-2.93 2.51-3.35 1.09-.27 1.9-1.25 1.9-2.42s-.81-2.15-1.9-2.42C1.06 6.41 0 5.07 0 3.48zm5.23 6.64l1.63.94 1.63-.94V8.23l-1.63-.94-1.63.94v1.89z"
        />
      </svg>
      Intuition
    </>
  );
  return homeLink
    ? <a className="logo" href="#/" aria-label="Intuition home">{mark}</a>
    : <span className="logo">{mark}</span>;
}

const RING_CENTRES: [number, number][] = [
  [355, 200], [345.55, 235.25], [319.75, 261.05], [284.5, 270.5], [249.25, 261.05], [223.45, 235.25],
  [214, 200], [223.45, 164.75], [249.25, 138.95], [284.5, 129.5], [319.75, 138.95], [345.55, 164.75],
];

/** The ring artwork from the brand file, in Deep blue lines. */
export function Rings() {
  return (
    <svg className="rings" viewBox="0 0 400 400" fill="none" aria-hidden="true">
      <g opacity=".7" style={{ stroke: 'var(--chart-highlight)' }} strokeWidth="1">
        {RING_CENTRES.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x - 84.5} cy={y} r="84.5" />
        ))}
      </g>
      <g opacity=".46" style={{ stroke: 'var(--chart-highlight)' }} strokeWidth=".8">
        <circle cx="200" cy="200" r="155.5" />
        <circle cx="200" cy="200" r="17" />
      </g>
    </svg>
  );
}
