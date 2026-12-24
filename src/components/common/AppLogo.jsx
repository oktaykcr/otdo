// Same mark as build/icon.svg, drawn in the theme's accent color.
export default function AppLogo({ size = 24, className = '' }) {
  return (
    <svg
      role="img"
      aria-label="OTDO"
      viewBox="100 100 824 824"
      width={size}
      height={size}
      className={`rounded-[22%] flex-none ${className}`}
    >
      <rect x="100" y="100" width="824" height="824" className="fill-accent" />
      <path d="M512 262a250 250 0 1 0 0 500h196a54 54 0 0 0 54-54V512A250 250 0 0 0 512 262Z" fill="#fff" />
      <path
        d="M406 520l76 76 146-158"
        fill="none"
        className="stroke-accent"
        strokeWidth="72"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
