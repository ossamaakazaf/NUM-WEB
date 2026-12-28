"use client";

// Titre animé de l'accueil, en 3D : « NUMEWEB » s'affiche en grand, puis le N et
// le W glissent l'un vers l'autre jusqu'au centre en chassant les autres lettres
// dans la profondeur, et se retournent en logo. Le logo flotte ensuite, et deux
// électrons tournent autour de lui. Un clic rejoue l'animation ; les
// visiteurs qui demandent moins d'animations voient directement le logo.

import { useEffect, useRef, useState } from "react";
import { OrbitesArriere, OrbitesAvant, useOrbites } from "./Orbites";

const LETTRES = ["N", "U", "M", "E", "W", "E", "B"];
const I_N = 0;
const I_W = 4;

const APPARITION = 70; // décalage entre les lettres
const DEPART = 1000; // début du glissement du N et du W
const GLISSE = 950;
const FUSION = DEPART + GLISSE; // le N et le W deviennent le logo
const GLISSEMENT = "cubic-bezier(.65,0,.35,1)";
const OMBRE = "drop-shadow(0 10px 14px rgba(37, 99, 235, .22))";

export default function LogoAnime() {
  const scene = useRef(null);
  const [tour, setTour] = useState(0);
  const electrons = useRef({});
  useOrbites(electrons);

  useEffect(() => {
    const el = scene.current;
    if (!el) return undefined;
    const lettres = [...el.querySelectorAll(".nw-ma-lettre")];
    const logo = el.querySelector(".nw-ma-logo3d");
    const eclat = el.querySelector(".nw-ma-eclat");
    const animations = [];
    // Seule l'apparition remplit « avant » : les étapes suivantes ne s'appliquent qu'une fois commencées
    const anime = (cible, images, options) => {
      if (cible?.animate) animations.push(cible.animate(images, { fill: "forwards", ...options }));
    };

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      lettres.forEach((l) => anime(l, [{ opacity: 0 }], { duration: 0 }));
      anime(logo, [{ opacity: 1, transform: "none" }], { duration: 0 });
      return () => animations.forEach((a) => a.cancel());
    }

    let annule = false;
    (document.fonts?.ready || Promise.resolve()).then(() => {
      if (annule) return;
      const cadre = el.getBoundingClientRect();
      const boites = lettres.map((l) => l.getBoundingClientRect());
      const centre = cadre.left + cadre.width / 2;
      const recouvrement = boites[I_N].height * 0.08;
      // Le N vient se coller au W, juste à gauche du centre ; le W juste à droite
      const dxN = centre + recouvrement - boites[I_N].right;
      const dxW = centre - recouvrement - boites[I_W].left;

      // 1. Le mot apparaît
      lettres.forEach((l, i) =>
        anime(
          l,
          [
            { opacity: 0, transform: "translateY(30%) translateZ(-120px) rotateX(-85deg)", filter: `blur(6px) ${OMBRE}` },
            { opacity: 1, transform: "none", filter: `blur(0px) ${OMBRE}` },
          ],
          { duration: 700, delay: i * APPARITION, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }
        )
      );

      // 2. Le N et le W glissent jusqu'au centre
      // (ils pivotent en profondeur pendant le trajet)
      anime(
        lettres[I_N],
        [
          { transform: "none" },
          { transform: `translateX(${dxN * 0.5}px) translateZ(90px) rotateY(-28deg)`, offset: 0.5 },
          { transform: `translateX(${dxN}px)` },
        ],
        { duration: GLISSE, delay: DEPART, easing: GLISSEMENT }
      );
      anime(
        lettres[I_W],
        [
          { transform: "none" },
          { transform: `translateX(${dxW * 0.5}px) translateZ(90px) rotateY(28deg)`, offset: 0.5 },
          { transform: `translateX(${dxW}px)` },
        ],
        { duration: GLISSE, delay: DEPART, easing: GLISSEMENT }
      );

      // 3. Les autres lettres s'effacent quand le N ou le W les atteint
      lettres.forEach((l, i) => {
        if (i === I_N || i === I_W) return;
        const b = boites[i];
        const parcours = i < I_W ? (b.left + b.width * 0.3 - boites[I_N].right) / dxN : (boites[I_W].right - b.left) / -dxW;
        const fraction = Math.min(0.75, Math.max(0, parcours || 0));
        anime(
          l,
          [
            { opacity: 1, transform: "none", filter: `blur(0px) ${OMBRE}` },
            {
              opacity: 0,
              transform: `translateZ(-260px) rotateY(${i < I_W ? 75 : -75}deg) rotateX(25deg)`,
              filter: `blur(6px) ${OMBRE}`,
            },
          ],
          { duration: 380, delay: DEPART + fraction * GLISSE * 0.7, easing: "ease-in" }
        );
      });

      // 4. Le N et le W fusionnent en logo
      [lettres[I_N], lettres[I_W]].forEach((l, k) =>
        anime(
          l,
          [
            { opacity: 1, transform: `translateX(${k ? dxW : dxN}px)` },
            { opacity: 0, transform: `translateX(${k ? dxW : dxN}px) rotateY(90deg) scale(.9)` },
          ],
          { duration: 360, delay: FUSION, easing: "ease-in" }
        )
      );
      anime(eclat, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, offset: 0.35 }, { opacity: 0, transform: "scale(1.5)" }], {
        duration: 900,
        delay: FUSION - 80,
        easing: "ease-out",
      });
      anime(
        logo,
        [
          { opacity: 0, transform: "rotateY(-90deg) scale(.7)" },
          { opacity: 1, transform: "rotateY(12deg) scale(1.04)", offset: 0.7 },
          { opacity: 1, transform: "none" },
        ],
        { duration: 800, delay: FUSION + 200, easing: "cubic-bezier(.2,.8,.2,1)" }
      );
    });

    return () => {
      annule = true;
      animations.forEach((a) => a.cancel());
    };
  }, [tour]);

  return (
    <div className="nw-ma" ref={scene} key={tour} onClick={() => setTour((n) => n + 1)} translate="no" aria-hidden="true">
      <div className="nw-ma-mot">
        {LETTRES.map((l, i) => (
          <span key={i} className={`nw-ma-lettre${i === I_N || i === I_W ? " nw-ma-nw" : ""}`}>
            {l}
          </span>
        ))}
      </div>
      <span className="nw-ma-eclat" />
      <div className="nw-ma-logo3d">
        <div className="nw-ma-flotte">
          <OrbitesArriere refs={electrons} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="nw-ma-logo" src="/logo-w.png" alt="" width="789" height="384" />
          <OrbitesAvant refs={electrons} />
        </div>
        <span className="nw-ma-ombre" />
      </div>
    </div>
  );
}
