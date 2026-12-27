import { LOGO, chemin } from "./trace";

// Logo NUMEWEB (le W et ses deux nœuds), en SVG net à toutes les tailles.
export default function LogoNW({ taille = 34, className = "" }) {
  const [debut, , , , , , fin] = LOGO;
  return (
    <svg
      className={`nw-logo-nw ${className}`}
      width={taille}
      height={taille}
      viewBox="174 40 292 192"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="nw-logo-degrade" x1="190" y1="0" x2="450" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <path
        d={chemin(LOGO)}
        fill="none"
        stroke="url(#nw-logo-degrade)"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[debut, fin].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="15" fill="#fff" stroke="url(#nw-logo-degrade)" strokeWidth="9" />
      ))}
    </svg>
  );
}
