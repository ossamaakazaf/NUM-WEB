// Rendu Markdown minimal et sûr (aucun HTML injecté) pour les réponses de l'IA :
// titres, listes, tableaux, **gras** et `code`.

function enLigne(texte, cle) {
  const morceaux = String(texte).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return morceaux.map((m, i) => {
    if (m.startsWith("**") && m.endsWith("**")) return <strong key={`${cle}-${i}`}>{m.slice(2, -2)}</strong>;
    if (m.startsWith("`") && m.endsWith("`")) return <code key={`${cle}-${i}`}>{m.slice(1, -1)}</code>;
    return m;
  });
}

const cellules = (ligne) =>
  ligne
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export default function Markdown({ texte }) {
  const lignes = String(texte || "").split("\n");
  const blocs = [];
  let i = 0;
  while (i < lignes.length) {
    const l = lignes[i];
    if (!l.trim()) {
      i += 1;
      continue;
    }
    const titre = l.match(/^(#{1,6})\s+(.*)/);
    if (titre) {
      blocs.push(<div key={i} className="nw-md-titre">{enLigne(titre[2], i)}</div>);
      i += 1;
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const tab = [];
      while (i < lignes.length && /^\s*\|/.test(lignes[i])) tab.push(lignes[i++]);
      const lignesTab = tab.filter((t) => !/^\s*\|?\s*:?-{2,}/.test(t)).map(cellules);
      const [entete, ...corps] = lignesTab;
      blocs.push(
        <div key={`t${i}`} className="nw-md-table">
          <table className="nw-table">
            <thead>
              <tr>{entete.map((c, j) => <th key={j}>{enLigne(c, j)}</th>)}</tr>
            </thead>
            <tbody>
              {corps.map((r, k) => (
                <tr key={k}>{r.map((c, j) => <td key={j}>{enLigne(c, `${k}-${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
      const ordonnee = /^\s*\d+[.)]/.test(l);
      const items = [];
      while (i < lignes.length && /^\s*([-*•]|\d+[.)])\s+/.test(lignes[i])) {
        items.push(lignes[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
        i += 1;
      }
      const Liste = ordonnee ? "ol" : "ul";
      blocs.push(
        <Liste key={`l${i}`} className="nw-md-liste">
          {items.map((it, k) => <li key={k}>{enLigne(it, k)}</li>)}
        </Liste>
      );
      continue;
    }
    blocs.push(<p key={i} className="nw-md-p">{enLigne(l, i)}</p>);
    i += 1;
  }
  return <div className="nw-md">{blocs}</div>;
}
