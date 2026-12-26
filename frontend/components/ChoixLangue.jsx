"use client";

// Sélecteur de langue du pied de page. « Automatique » suit la langue du navigateur.

import { useEffect, useState } from "react";
import { LANGUES, CLE_LANGUE, choisirLangue, codeLangue } from "../lib/langue";

export default function ChoixLangue() {
  const [choix, setChoix] = useState("");
  useEffect(() => {
    try {
      // Lecture après l'affichage : le serveur ne connaît pas le choix du visiteur
      const v = codeLangue(localStorage.getItem(CLE_LANGUE)) || "";
      if (v) queueMicrotask(() => setChoix(v));
    } catch {}
  }, []);

  return (
    <label className="nw-langue" translate="no">
      <span aria-hidden="true">🌐</span>
      <select
        value={choix}
        onChange={(e) => choisirLangue(e.target.value || null)}
        aria-label="Langue du site / Site language"
      >
        <option value="">Automatique / Auto</option>
        {LANGUES.map(([code, nom]) => (
          <option key={code} value={code}>
            {nom}
          </option>
        ))}
      </select>
    </label>
  );
}
