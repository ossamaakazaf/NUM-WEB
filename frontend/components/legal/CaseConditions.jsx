// Case obligatoire à cocher avant de créer un compte : acceptation des conditions
// générales et prise de connaissance de la politique de confidentialité.
export default function CaseConditions({ coche, onChange, professionnel = false }) {
  return (
    <label className="nw-case">
      <input type="checkbox" checked={coche} onChange={(e) => onChange(e.target.checked)} required />
      <span>
        {professionnel && "Je crée ce compte pour le compte d’une entreprise ou d’un professionnel. "}
        J’accepte les{" "}
        <a href="/conditions-generales" target="_blank" rel="noopener">
          conditions générales de vente et d’utilisation
        </a>{" "}
        et j’ai pris connaissance de la{" "}
        <a href="/confidentialite" target="_blank" rel="noopener">
          politique de confidentialité
        </a>
        . *
      </span>
    </label>
  );
}
