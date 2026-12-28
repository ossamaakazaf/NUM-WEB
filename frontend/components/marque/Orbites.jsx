"use client";

// Deux électrons en orbite autour du logo. Chaque orbite est une ellipse inclinée ;
// la moitié « arrière » est dessinée derrière le logo, la moitié « avant » devant,
// et chaque électron passe d'un calque à l'autre en faisant le tour.
// Coordonnées : le logo occupe x 0 → 100, y 0 → 48,7.

import { useEffect } from "react";

const CADRE = "-40 -29.2 180 107.05"; // le logo agrandi de 40 % à gauche et à droite, 60 % en haut et en bas
const CX = 50;
const CY = 23;
const ORBITES = [
  { a: 80, b: 31, angle: -14, periode: 4200, sens: 1 },
  { a: 80, b: 31, angle: 14, periode: 5400, sens: -1 },
];
const TRAINEE = [0, 0.09, 0.18]; // l'électron puis deux reflets qui le suivent
const RAYONS = [1.9, 1.2, 0.8];

function point({ a, b, angle }, t) {
  const p = (angle * Math.PI) / 180;
  const x = a * Math.cos(t);
  const y = b * Math.sin(t);
  return [CX + x * Math.cos(p) - y * Math.sin(p), CY + x * Math.sin(p) + y * Math.cos(p)];
}

// Demi-ellipse : avant (sin t > 0, en bas) ou arrière (en haut)
function arc(o, avant) {
  const pts = [];
  for (let i = 0; i <= 48; i += 1) pts.push(point(o, (avant ? 0 : Math.PI) + (i / 48) * Math.PI));
  return "M" + pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" L");
}

function Calque({ avant, refs }) {
  return (
    <svg className={`nw-orb ${avant ? "avant" : "arriere"}`} viewBox={CADRE} aria-hidden="true">
      <defs>
        <radialGradient id={`nw-orb-e-${avant}`} cx="35%" cy="35%" r="65%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#2563eb" />
        </radialGradient>
        <filter id={`nw-orb-lueur-${avant}`} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="1.1" result="f" />
          <feMerge>
            <feMergeNode in="f" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {ORBITES.map((o, i) => (
        <path key={i} d={arc(o, avant)} fill="none" stroke="rgba(56,189,248,.55)" strokeWidth=".35" />
      ))}
      <g filter={`url(#nw-orb-lueur-${avant})`}>
        {ORBITES.map((o, i) =>
          TRAINEE.map((_, k) => (
            <circle
              key={`${i}-${k}`}
              ref={(el) => (refs.current[`${avant}-${i}-${k}`] = el)}
              r="0"
              fill={`url(#nw-orb-e-${avant})`}
              opacity={k ? 0.5 / k : 1}
            />
          ))
        )}
      </g>
    </svg>
  );
}

export function OrbitesArriere({ refs }) {
  return <Calque avant={false} refs={refs} />;
}
export function OrbitesAvant({ refs }) {
  return <Calque avant refs={refs} />;
}

// Anime les électrons des deux calques
export function useOrbites(refs) {
  useEffect(() => {
    const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf;
    const image = (now) => {
      ORBITES.forEach((o, i) => {
        const base = o.sens * ((now - t0) / o.periode) * 2 * Math.PI + i * 2.2;
        TRAINEE.forEach((retard, k) => {
          const t = base - o.sens * retard;
          const [x, y] = point(o, t);
          const profondeur = Math.sin(t); // > 0 : devant le logo
          const r = RAYONS[k] * (1 + 0.35 * profondeur);
          for (const avant of [true, false]) {
            const c = refs.current[`${avant}-${i}-${k}`];
            if (!c) continue;
            c.setAttribute("cx", x.toFixed(2));
            c.setAttribute("cy", y.toFixed(2));
            c.setAttribute("r", (avant === profondeur > 0 ? r : 0).toFixed(2));
          }
        });
      });
      if (!reduit) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, [refs]);
}
