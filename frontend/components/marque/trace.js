// Tracé du logo NUMEWEB : un W relié à deux nœuds, dessiné d'un seul trait.
// Les mêmes points servent au logo de l'en-tête et à l'animation d'accueil.

export const LOGO = [
  [190, 85],
  [228, 85],
  [266, 185],
  [320, 110],
  [374, 185],
  [412, 85],
  [450, 85],
];

export const chemin = (points) => "M" + points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
