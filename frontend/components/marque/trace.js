// Ligne médiane du W du logo NUMEWEB (public/logo-w.png), dans le cadre de
// l'animation d'accueil : le N et le W s'y rejoignent avant que le logo apparaisse.
// Le logo y est placé en x = 185, y = 70, sur 270 × 131,4.

export const LOGO_IMAGE = { x: 185, y: 70, largeur: 270, hauteur: 131.4 };

export const LOGO = [
  [201.4, 86.1],
  [234.6, 86.1],
  [275, 192.8],
  [320.1, 114.1],
  [365.6, 192.8],
  [405.6, 86.1],
  [439.4, 86.1],
];

export const chemin = (points) => "M" + points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
