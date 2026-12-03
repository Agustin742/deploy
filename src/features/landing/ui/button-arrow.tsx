/** Arrow that slides a few pixels on hover; decorative, the link text carries the meaning. */
export function ButtonArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="lp-btn-arrow size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 10h12m-5-5 5 5-5 5" />
    </svg>
  );
}
