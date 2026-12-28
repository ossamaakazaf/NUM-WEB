'use client';

// Titre animé de l'accueil. « NUMEWEB » s'affiche en grand, puis le N et le W
// glissent l'un vers l'autre et se déforment progressivement jusqu'à épouser
// exactement les deux moitiés du logo, pendant que les autres lettres se fondent
// vers le centre. Le relief du logo apparaît alors sur cette forme, qui flotte
// ensuite doucement en 3D ; deux électrons font le tour de son contour.
// Toute la séquence suit une seule horloge, image par image : aucune étape ne
// s'arrête avant que la suivante commence. Un clic rejoue l'animation ; les
// visiteurs qui demandent moins d'animations voient directement le logo.

import { useEffect, useRef, useState } from 'react';
import Electrons from './Electrons';
import F from './fusion-donnees';

const [VX, VY, VW, VH] = F.vue;
const [LX, LY, LW, LH] = F.logo;
const pct = (v, base) => `${(v * 100) / base}%`;

const borne = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
const sortie = (u) => 1 - (1 - u) ** 3;
const douce = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const lisse = (u) => u * u * (3 - 2 * u);
const phase = (t, debut, duree) => borne((t - debut) / duree);

// Moments clés, en millisecondes
const FIN_APPARITION = 1200;
const RASSEMBLE = [1000, 1500]; // le N et le W se rapprochent
const FOND = [1500, 1300]; // ils prennent la forme du logo
const RELIEF = [2550, 550]; // le relief du logo apparaît
const FLOTTE = 2900; // le logo commence à flotter
const FIN = 3500; // après : seuls le flottement et les électrons bougent

const centre = (pts) => {
  let x = 0;
  let y = 0;
  for (let i = 0; i < pts.length; i += 2) {
    x += pts[i];
    y += pts[i + 1];
  }
  return [(2 * x) / pts.length, (2 * y) / pts.length];
};
const FORMES = [
  {
    src: F.n,
    cible: F.nCible,
    c: centre(F.n),
    dx: centre(F.nCible)[0] - centre(F.n)[0],
  },
  {
    src: F.w,
    cible: F.wCible,
    c: centre(F.w),
    dx: centre(F.wCible)[0] - centre(F.w)[0],
  },
];
// Moment du rassemblement (0 → 1) où le N ou le W atteint chaque lettre : elle
// commence à se fondre juste avant ; celles de droite suivent le W vers le centre
const BORD_N = Math.max(...F.n.filter((_, i) => i % 2 === 0));
const BORD_W = Math.min(...F.w.filter((_, i) => i % 2 === 0));
const ATTEINT = F.autres.map((l) => {
  const parN = (l.cx - 22 - BORD_N) / FORMES[0].dx; // le N arrive par la gauche
  const parW = (l.cx + 22 - BORD_W) / FORMES[1].dx; // le W arrive par la droite
  if (l.cx > F.wCentre) return 0.25;
  return Math.min(parN, l.cx < BORD_W ? parW : Infinity);
});

export default function LogoAnime() {
  const scene = useRef(null);
  const [tour, setTour] = useState(0);

  useEffect(() => {
    const el = scene.current;
    if (!el) return undefined;
    const vue = el.querySelector('.nw-ma-scene');
    const autres = [...el.querySelectorAll('.nw-ma-autre')];
    const formes = [...el.querySelectorAll('.nw-ma-forme')];
    const relief = el.querySelector('.nw-ma-relief');
    const electrons = el.querySelector('.nw-ma-electrons');
    const ombre = el.querySelector('.nw-ma-ombre');
    const reduit = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const t0 = performance.now();
    let fini = false;
    let raf;

    const image = (now) => {
      const t = reduit ? 10000 : now - t0; // moins d'animations : état final
      const g = douce(phase(t, ...RASSEMBLE));

      if (!fini) {
        // Les autres lettres apparaissent puis se fondent vers le centre
        autres.forEach((p, k) => {
          const l = F.autres[k];
          const i = k < 3 ? k + 1 : k + 2; // rang dans NUMEWEB
          const a = sortie(phase(t, 70 * i, 700));
          const u = douce(borne((g - Math.max(0.03, ATTEINT[k] - 0.3)) / 0.3));
          const dx = (F.centre - l.cx) * 0.3 * u;
          const dy = 26 * (1 - a) - 6 * u;
          const s = (0.92 + 0.08 * a) * (1 - 0.55 * u);
          p.setAttribute(
            'transform',
            `translate(${l.cx + dx} ${l.cy + dy}) scale(${s}) translate(${-l.cx} ${-l.cy})`,
          );
          p.setAttribute('opacity', (a * (1 - u) ** 1.8).toFixed(3));
        });
        // Le N et le W glissent et se déforment en moitiés du logo
        const m = douce(phase(t, ...FOND));
        formes.forEach((p, k) => {
          const f = FORMES[k];
          const i = k ? 4 : 0;
          const a = sortie(phase(t, 70 * i, 700));
          const bombe = (0.92 + 0.08 * a) * (1 + 0.07 * Math.sin(Math.PI * g));
          const dy = 26 * (1 - a);
          let d = '';
          for (let j = 0; j < f.src.length; j += 2) {
            const sx = f.c[0] + (f.src[j] - f.c[0]) * bombe + f.dx * g;
            const sy = f.c[1] + (f.src[j + 1] - f.c[1]) * bombe + dy;
            const x = sx + (f.cible[j] - sx) * m;
            const y = sy + (f.cible[j + 1] - sy) * m;
            d += `${j ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
          }
          p.setAttribute('d', d + 'Z');
          p.setAttribute(
            'opacity',
            (a * (1 - lisse(phase(t, 3050, 350)))).toFixed(3),
          );
        });
        relief.setAttribute('opacity', lisse(phase(t, ...RELIEF)).toFixed(3));
        if (t > FIN) fini = true;
      }

      // Mouvement d'ensemble en 3D : bascule à l'arrivée, léger pivot pendant la
      // fusion, puis flottement qui démarre en douceur
      const f = reduit ? 0 : lisse(phase(t, FLOTTE, 1600));
      const w = ((t - FLOTTE) / 6500) * 2 * Math.PI;
      const rx =
        22 * (1 - sortie(phase(t, 0, FIN_APPARITION))) + 3 * Math.cos(w) * f;
      const ry = 9 * Math.sin(Math.PI * g) * (1 - f) + 13 * Math.sin(w) * f;
      const haut = (0.5 - 0.5 * Math.cos(w)) * f;
      vue.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(${(-5 * haut).toFixed(2)}%)`;
      const e = lisse(phase(t, 3000, 700));
      electrons.style.opacity = e.toFixed(3);
      ombre.style.opacity = (
        lisse(phase(t, 2600, 700)) *
        (1 - 0.4 * haut)
      ).toFixed(3);
      ombre.style.transform = `scale(${(1 - 0.18 * haut).toFixed(3)})`;

      if (!reduit) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, [tour]);

  return (
    <div
      className="nw-ma"
      ref={scene}
      key={tour}
      onClick={() => setTour((n) => n + 1)}
      translate="no"
      aria-hidden="true"
    >
      <span
        className="nw-ma-ombre"
        style={{
          left: pct(F.centre - 62 - VX, VW),
          width: pct(124, VW),
          top: pct(LY + LH + 2 - VY, VH),
        }}
      />
      <div className="nw-ma-scene">
        <svg className="nw-ma-svg" viewBox={F.vue.join(' ')} aria-hidden="true">
          <defs>
            <linearGradient id="nw-ma-bleu" x1="0" y1="0" x2="0" y2="1">
              {/* Mêmes couleurs que le logo (relevées sur logo-w.png), du haut vers le bas de chaque forme */}
              <stop offset="0" stopColor="#7ee5ff" />
              <stop offset=".2" stopColor="#69d6ff" />
              <stop offset=".4" stopColor="#3eb1fd" />
              <stop offset=".6" stopColor="#1d8cf9" />
              <stop offset=".8" stopColor="#0254ea" />
              <stop offset="1" stopColor="#0035cd" />
            </linearGradient>
            <filter
              id="nw-ma-portee"
              x="-20%"
              y="-20%"
              width="140%"
              height="160%"
            >
              <feDropShadow
                dx="0"
                dy="4"
                stdDeviation="5"
                floodColor="#1d4ed8"
                floodOpacity=".28"
              />
            </filter>
          </defs>
          {F.autres.map((l, k) => (
            <path
              key={k}
              className="nw-ma-autre"
              d={l.d}
              fill="url(#nw-ma-bleu)"
              opacity="0"
            />
          ))}
          {FORMES.map((_, k) => (
            <path
              key={k}
              className="nw-ma-forme"
              fill="url(#nw-ma-bleu)"
              opacity="0"
            />
          ))}
          <image
            className="nw-ma-relief"
            href="/logo-w.png"
            x={LX}
            y={LY}
            width={LW}
            height={LH}
            opacity="0"
            filter="url(#nw-ma-portee)"
          />
        </svg>
        <div
          className="nw-ma-electrons"
          style={{
            left: pct(LX - VX, VW),
            top: pct(LY - VY, VH),
            width: pct(LW, VW),
            height: pct(LH, VH),
          }}
        >
          <Electrons />
        </div>
      </div>
    </div>
  );
}
