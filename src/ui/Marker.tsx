/** The folded evidence card, the same shape as the tents in the room. */
export function Marker({ n }: { n?: number }) {
  return (
    <svg className="marker" viewBox="0 0 20 18" aria-hidden="true" focusable="false">
      <path d="M4 0h12l4 18H0z" />
      {n !== undefined && (
        <text x="10" y="13.5" textAnchor="middle">
          {n}
        </text>
      )}
    </svg>
  );
}
