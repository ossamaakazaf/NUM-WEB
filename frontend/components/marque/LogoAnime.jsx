'use client';

// Titre animé de l'accueil, en 3D : « NUMEWEB » s'affiche en grand, puis le N et
// le W glissent l'un vers l'autre jusqu'au centre en chassant les autres lettres
// dans la profondeur, et fondent l'un dans l'autre jusqu'à devenir le logo
// (effet de matière liquide : flou + seuil de transparence pendant la fusion). Le logo flotte ensuite, et deux
// électrons font le tour de son contour. Un clic rejoue l'animation ; les
// visiteurs qui demandent moins d'animations voient directement le logo.

import { useEffect, useRef, useState } from 'react';
import Electrons from './Electrons';

const LETTRES = ['N', 'U', 'M', 'E', 'W', 'E', 'B'];
const I_N = 0;
const I_W = 4;

const APPARITION = 70; // décalage entre les lettres
const DEPART = 1000; // début du glissement du N et du W
const GLISSE = 950;
const FUSION = DEPART + GLISSE; // le N et le W deviennent le logo
const GLISSEMENT = 'cubic-bezier(.65,0,.35,1)';
const OMBRE = 'drop-shadow(0 10px 14px rgba(37, 99, 235, .22))';

export default function LogoAnime() {
  const scene = useRef(null);
  const [tour, setTour] = useState(0);

  useEffect(() => {
    const el = scene.current;
    if (!el) return undefined;
    const lettres = [...el.querySelectorAll('.nw-ma-lettre')];
    const logo = el.querySelector('.nw-ma-logo3d');
    const fonte = el.querySelector('.nw-ma-fonte');
    const flou = el.querySelector('.nw-fonte-flou');
    const animations = [];
    // Seule l'apparition remplit « avant » : les étapes suivantes ne s'appliquent qu'une fois commencées
    const anime = (cible, images, options) => {
      if (cible?.animate)
        animations.push(
          cible.animate(images, { fill: 'forwards', ...options }),
        );
    };

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      lettres.forEach((l) => anime(l, [{ opacity: 0 }], { duration: 0 }));
      anime(logo, [{ opacity: 1, transform: 'none' }], { duration: 0 });
      return () => animations.forEach((a) => a.cancel());
    }

    let annule = false;
    let rafFonte;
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
            {
              opacity: 0,
              transform: 'translateY(30%) translateZ(-120px) rotateX(-85deg)',
              filter: `blur(6px) ${OMBRE}`,
            },
            { opacity: 1, transform: 'none', filter: `blur(0px) ${OMBRE}` },
          ],
          {
            duration: 700,
            delay: i * APPARITION,
            easing: 'cubic-bezier(.2,.8,.2,1)',
            fill: 'both',
          },
        ),
      );

      // 2. Le N et le W glissent jusqu'au centre
      // (ils pivotent en profondeur pendant le trajet)
      anime(
        lettres[I_N],
        [
          { transform: 'none' },
          {
            transform: `translateX(${dxN * 0.5}px) translateZ(90px) rotateY(-28deg)`,
            offset: 0.5,
          },
          { transform: `translateX(${dxN}px)` },
        ],
        { duration: GLISSE, delay: DEPART, easing: GLISSEMENT },
      );
      anime(
        lettres[I_W],
        [
          { transform: 'none' },
          {
            transform: `translateX(${dxW * 0.5}px) translateZ(90px) rotateY(28deg)`,
            offset: 0.5,
          },
          { transform: `translateX(${dxW}px)` },
        ],
        { duration: GLISSE, delay: DEPART, easing: GLISSEMENT },
      );

      // 3. Les autres lettres s'effacent quand le N ou le W les atteint
      lettres.forEach((l, i) => {
        if (i === I_N || i === I_W) return;
        const b = boites[i];
        const parcours =
          i < I_W
            ? (b.left + b.width * 0.3 - boites[I_N].right) / dxN
            : (boites[I_W].right - b.left) / -dxW;
        const fraction = Math.min(0.75, Math.max(0, parcours || 0));
        anime(
          l,
          [
            { opacity: 1, transform: 'none', filter: `blur(0px) ${OMBRE}` },
            {
              opacity: 0,
              transform: `translateZ(-260px) rotateY(${i < I_W ? 75 : -75}deg) rotateX(25deg)`,
              filter: `blur(6px) ${OMBRE}`,
            },
          ],
          {
            duration: 380,
            delay: DEPART + fraction * GLISSE * 0.7,
            easing: 'ease-in',
          },
        );
      });

      // 4. Le N et le W fondent l'un dans l'autre et deviennent le logo.
      //    Ils convergent vers le centre en se fondant pendant que le logo se forme ;
      //    un filtre « matière liquide » soude les formes pendant toute la fusion.
      const versCentre = (i, dx) =>
        centre - (boites[i].left + dx + boites[i].width / 2);
      [
        [I_N, dxN],
        [I_W, dxW],
      ].forEach(([i, dx]) => {
        const v = versCentre(i, dx);
        anime(
          lettres[i],
          [
            { opacity: 1, transform: `translateX(${dx}px)` },
            {
              opacity: 1,
              transform: `translateX(${dx + v * 0.55}px) scale(.94)`,
              offset: 0.45,
            },
            { opacity: 0, transform: `translateX(${dx + v}px) scale(.82)` },
          ],
          {
            duration: 850,
            delay: FUSION - 60,
            easing: 'cubic-bezier(.45,0,.25,1)',
          },
        );
      });
      anime(
        logo,
        [
          { opacity: 0, transform: 'scale(.8)' },
          { opacity: 1, transform: 'scale(1.03)', offset: 0.7 },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 950,
          delay: FUSION + 40,
          easing: 'cubic-bezier(.3,.7,.3,1)',
        },
      );
      const pic = boites[I_N].height * 0.085;
      const debut = performance.now() + FUSION - 160; // même origine que les délais des animations
      const duree = 1150;
      const fondre = (now) => {
        const u = (now - debut) / duree;
        if (u >= 1) {
          fonte.style.filter = '';
          flou.setAttribute('stdDeviation', '0');
          return;
        }
        if (u > 0) {
          fonte.style.filter = 'url(#nw-fonte)';
          flou.setAttribute(
            'stdDeviation',
            (pic * Math.pow(Math.sin(Math.PI * u), 0.8)).toFixed(2),
          );
        }
        rafFonte = requestAnimationFrame(fondre);
      };
      if (fonte && flou) rafFonte = requestAnimationFrame(fondre);
    });

    return () => {
      annule = true;
      cancelAnimationFrame(rafFonte);
      if (fonte) fonte.style.filter = '';
      animations.forEach((a) => a.cancel());
    };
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
      <svg className="nw-fonte-defs" width="0" height="0" aria-hidden="true">
        <filter id="nw-fonte" x="-20%" y="-30%" width="140%" height="160%">
          <feGaussianBlur
            className="nw-fonte-flou"
            in="SourceGraphic"
            stdDeviation="0"
            result="flou"
          />
          <feColorMatrix
            in="flou"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
            result="liquide"
          />
          <feComposite in="SourceGraphic" in2="liquide" operator="atop" />
        </filter>
      </svg>
      <div className="nw-ma-fonte">
        <div className="nw-ma-mot">
          {LETTRES.map((l, i) => (
            <span
              key={i}
              className={`nw-ma-lettre${i === I_N || i === I_W ? ' nw-ma-nw' : ''}`}
            >
              {l}
            </span>
          ))}
        </div>
        <div className="nw-ma-logo3d">
          <div className="nw-ma-flotte">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="nw-ma-logo"
              src="/logo-w.png"
              alt=""
              width="789"
              height="384"
            />
            <Electrons />
          </div>
          <span className="nw-ma-ombre" />
        </div>
      </div>
    </div>
  );
}
