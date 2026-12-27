"use client";

// Titre animé de l'accueil : « NUMEWEB » se dessine, puis le N et le W se
// rejoignent pour former le logo. Un clic rejoue l'animation ; les visiteurs
// qui demandent moins d'animations voient directement le logo final.

import { useEffect, useRef, useState } from "react";
import { LOGO, LOGO_IMAGE, chemin } from "./trace";

const H = 90; // haut des lettres
const B = 190; // bas des lettres
// Positions des lettres (gauche) dans un cadre de 640 × 320
const X = { N: 49, U: 125, M: 201, E1: 291, W: 359, E2: 469, B: 537 };

const N = [
  [X.N, B],
  [X.N, H],
  [X.N + 56, B],
  [X.N + 56, H],
];
const W = [
  [X.W, H],
  [X.W + 22, B],
  [X.W + 45, 120],
  [X.W + 68, B],
  [X.W + 90, H],
];
// Le N devient la première moitié du logo, le W la seconde : ils se rejoignent au centre
const N_FIN = LOGO.slice(0, 4);
const W_FIN = LOGO.slice(2);

const u = X.U, m = X.M, b = X.B;
const AUTRES = [
  `M${u},${H} L${u},155 Q${u},${B} ${u + 28},${B} Q${u + 56},${B} ${u + 56},155 L${u + 56},${H}`,
  `M${m},${B} L${m},${H} L${m + 35},150 L${m + 70},${H} L${m + 70},${B}`,
  ...[X.E1, X.E2].map((e) => `M${e + 48},${H} L${e},${H} L${e},${B} L${e + 48},${B} M${e},140 L${e + 40},140`),
  `M${b},${H} L${b},${B} L${b + 30},${B} Q${b + 54},${B} ${b + 54},165 Q${b + 54},140 ${b + 28},140 L${b},140 ` +
    `M${b + 28},140 Q${b + 50},140 ${b + 50},115 Q${b + 50},${H} ${b + 26},${H} L${b},${H}`,
];
// Ordre d'apparition des lettres : N U M E W E B
const ORDRE = { N: 0, U: 1, M: 2, E1: 3, W: 4, E2: 5, B: 6 };
const RETARDS_AUTRES = [ORDRE.U, ORDRE.M, ORDRE.E1, ORDRE.E2, ORDRE.B];

const MORPH_DEBUT = 1250;
const MORPH_DUREE = 850;

const adoucir = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const melange = (a, z, t) => a.map(([x, y], i) => [x + (z[i][0] - x) * t, y + (z[i][1] - y) * t]);

export default function LogoAnime() {
  const [tour, setTour] = useState(0); // chaque clic rejoue l'animation
  const [joue, setJoue] = useState(false);
  const refN = useRef(null);
  const refW = useRef(null);

  useEffect(() => {
    const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now() - (reduit ? MORPH_DEBUT + MORPH_DUREE : 0);
    let raf;
    const image = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0 - MORPH_DEBUT) / MORPH_DUREE));
      const k = adoucir(p);
      const largeur = String(14 + 22 * k);
      for (const [ref, depart, arrivee] of [
        [refN, N, N_FIN],
        [refW, W, W_FIN],
      ]) {
        ref.current?.setAttribute("d", chemin(melange(depart, arrivee, k)));
        ref.current?.setAttribute("stroke-width", largeur);
      }
      if (p < 1) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    queueMicrotask(() => setJoue(true));
    return () => cancelAnimationFrame(raf);
  }, [tour]);

  function rejouer() {
    setJoue(false);
    setTour((n) => n + 1);
  }

  return (
    <svg
      key={tour}
      className={`nw-logo-anime${joue ? " joue" : ""}`}
      viewBox="0 62 640 226"
      translate="no"
      role="img"
      aria-label="NUMEWEB"
      onClick={rejouer}
    >
      <defs>
        <linearGradient id="nw-anime-degrade" x1="150" y1="0" x2="490" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
        <filter id="nw-anime-lueur" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="6" result="flou" />
          <feColorMatrix in="flou" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .45 0" result="halo" />
          <feMerge>
            <feMergeNode in="halo" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g
        fill="none"
        stroke="url(#nw-anime-degrade)"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#nw-anime-lueur)"
      >
        {AUTRES.map((d, i) => (
          <path key={i} d={d} pathLength="1" className="nw-anime-lettre nw-anime-autre" style={{ "--i": RETARDS_AUTRES[i] }} />
        ))}
        <path ref={refN} d={chemin(N)} pathLength="1" className="nw-anime-lettre nw-anime-nw" style={{ "--i": ORDRE.N }} />
        <path ref={refW} d={chemin(W)} pathLength="1" className="nw-anime-lettre nw-anime-nw" style={{ "--i": ORDRE.W }} />
      </g>
      <image
        href="/logo-w.png"
        x={LOGO_IMAGE.x}
        y={LOGO_IMAGE.y}
        width={LOGO_IMAGE.largeur}
        height={LOGO_IMAGE.hauteur}
        className="nw-anime-image"
      />
      <text x="326" y="258" textAnchor="middle" className="nw-anime-nom">
        NUMEWEB
      </text>
    </svg>
  );
}
