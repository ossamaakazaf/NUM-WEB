"use client";

// Fenêtre d'aperçu d'une facture : le PDF tel qu'il sera envoyé, filigrané « APERÇU ».
// `url` : adresse du PDF (lien d'API ou blob:) ; `actions` : boutons affichés en bas.

import { useEffect, useState } from "react";

export default function Apercu({ url, onClose, actions, titre = "Aperçu de la facture" }) {
  // Certains navigateurs (Chrome sur Android notamment) n'affichent pas de PDF
  // dans la page : on propose alors de l'ouvrir dans le lecteur de l'appareil.
  // (la fenêtre ne s'ouvre qu'après un clic : `navigator` existe toujours ici)
  const [lecteurPdf] = useState(() => typeof navigator === "undefined" || navigator.pdfViewerEnabled !== false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="nw-apercu-fond" role="dialog" aria-modal="true" aria-label={titre} onClick={onClose}>
      <div className="nw-apercu" onClick={(e) => e.stopPropagation()}>
        <div className="nw-apercu-tete">
          <strong>{titre}</strong>
          <div className="nw-actions">
            <a className="nw-btn" href={url} target="_blank" rel="noreferrer">
              Ouvrir en plein écran
            </a>
            <button type="button" className="nw-btn" onClick={onClose} aria-label="Fermer l’aperçu">
              ✕
            </button>
          </div>
        </div>
        {lecteurPdf ? (
          <iframe className="nw-apercu-pdf" src={`${url}#view=FitH`} title={titre} />
        ) : (
          <div className="nw-apercu-pdf nw-apercu-sans-lecteur">
            <div className="nw-apercu-icone" aria-hidden="true">📄</div>
            <p>Votre navigateur n’affiche pas les PDF dans la page.</p>
            <a className="nw-btn nw-btn-primaire" href={url} target="_blank" rel="noreferrer" download="apercu-facture.pdf">
              Ouvrir l’aperçu (PDF)
            </a>
          </div>
        )}
        {actions && <div className="nw-apercu-pied">{actions}</div>}
      </div>
    </div>
  );
}
