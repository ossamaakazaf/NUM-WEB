import Image from "next/image";

// Le W du logo NUMEWEB, tiré du logo d'origine (sans le nom écrit dessous).
export default function LogoNW({ largeur = 44, className = "" }) {
  return (
    <Image
      src="/logo-w.png"
      alt=""
      width={largeur}
      height={Math.round((largeur * 384) / 789)}
      className={`nw-logo-nw ${className}`}
      priority
    />
  );
}
