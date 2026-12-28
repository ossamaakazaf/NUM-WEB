"use client";

// Deux électrons qui font le tour du logo en suivant exactement son contour
// (tracé à partir de public/logo-w.png, image de 789 × 384), chacun suivi
// d'une traînée lumineuse. Ils partent de deux points opposés du contour.

import { useEffect, useRef } from "react";

export const CONTOUR =
  "M3.5,46.0 L4.5,38.0 L10.5,24.0 L20.0,13.5 L30.0,7.5 L38.0,4.5 L54.0,3.5 L74.0,10.5 L75.0,13.5 L76.0,12.5 L83.5,19.0 L90.0,29.5 L208.0,29.5 L275.0,190.5 L278.5,186.0 L346.0,29.5 L444.0,29.5 L475.5,101.0 L484.5,123.0 L483.5,125.0 L485.5,125.0 L510.5,187.0 L514.0,190.5 L557.5,86.0 L584.0,29.5 L700.0,29.5 L705.5,20.0 L712.0,13.5 L727.0,5.5 L730.0,6.5 L731.0,4.5 L744.0,3.5 L757.0,6.5 L765.0,10.5 L775.5,20.0 L779.5,26.0 L778.5,29.0 L780.0,27.5 L781.5,30.0 L784.5,41.0 L784.5,55.0 L782.5,63.0 L776.5,74.0 L761.0,87.5 L747.0,92.5 L730.0,91.5 L714.0,83.5 L705.5,75.0 L698.0,61.5 L674.5,62.0 L675.5,64.0 L671.5,74.0 L633.5,162.0 L586.5,268.0 L583.5,271.0 L584.5,273.0 L582.5,277.0 L580.5,277.0 L581.5,279.0 L577.5,289.0 L538.5,377.0 L536.0,379.5 L536.0,379.5 L499.0,379.5 L496.5,378.0 L395.0,147.5 L337.5,279.0 L334.5,285.0 L332.5,285.0 L333.5,287.0 L331.5,292.0 L293.5,378.0 L292.0,379.5 L252.0,378.5 L114.5,63.0 L113.0,61.5 L91.0,61.5 L87.5,70.0 L80.5,79.0 L65.0,89.5 L54.0,92.5 L43.0,92.5 L38.0,91.5 L38.0,89.5 L34.0,90.5 L21.0,83.5 L11.5,73.0 L6.5,64.0 Z";

const TOUR = 7000; // durée d'un tour complet, en ms
const TRAINEE = 130; // longueur de la traînée, sur 1000

export default function Electrons() {
  const svg = useRef(null);

  useEffect(() => {
    const el = svg.current;
    if (!el) return undefined;
    const guide = el.querySelector(".nw-el-guide");
    const total = guide.getTotalLength();
    const electrons = [...el.querySelectorAll(".nw-el")];
    const traines = [...el.querySelectorAll(".nw-el-trainee")];
    const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf;
    const image = (now) => {
      electrons.forEach((e, i) => {
        // position sur le contour, de 0 à 1000 ; le second électron part à l'opposé
        const pos = (((now - t0) / TOUR) * 1000 + i * 500) % 1000;
        const p = guide.getPointAtLength((pos / 1000) * total);
        e.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
        traines[i].setAttribute("stroke-dashoffset", String(-(pos - TRAINEE)));
      });
      if (!reduit) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <svg ref={svg} className="nw-electrons" viewBox="0 0 789 384" aria-hidden="true">
      <defs>
        <radialGradient id="nw-el-coeur" cx="35%" cy="35%" r="65%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#ffffff" />
          <stop offset="1" stopColor="#7dd3fc" />
        </radialGradient>
        <linearGradient id="nw-el-degrade" x1="0" y1="0" x2="789" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e0f2fe" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
        <filter id="nw-el-lueur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" result="f" />
          <feColorMatrix in="f" type="matrix" values="0 0 0 0 .22  0 0 0 0 .74  0 0 0 0 .97  0 0 0 1.6 0" result="f" />
          <feMerge>
            <feMergeNode in="f" />
            <feMergeNode in="f" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path className="nw-el-guide" d={CONTOUR} fill="none" stroke="none" />
      <g filter="url(#nw-el-lueur)">
        {[0, 1].map((i) => (
          <path
            key={i}
            className="nw-el-trainee"
            d={CONTOUR}
            pathLength="1000"
            fill="none"
            stroke="url(#nw-el-degrade)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${TRAINEE} ${1000 - TRAINEE}`}
          />
        ))}
        {[0, 1].map((i) => (
          <circle key={i} className="nw-el" r="14" fill="url(#nw-el-coeur)" />
        ))}
      </g>
    </svg>
  );
}
