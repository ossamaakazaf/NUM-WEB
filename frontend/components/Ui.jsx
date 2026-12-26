import Link from "next/link";

export function Container({ children }) {
  return <div style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 20px 70px" }}>{children}</div>;
}

export function Kicker({ children }) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        color: "#2563eb",
        letterSpacing: ".14em",
        textTransform: "uppercase",
        fontSize: 12,
        fontWeight: 700,
        padding: "6px 12px",
        borderRadius: 999,
        background: "#eaf2ff",
        border: "1px solid #dde8fb",
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  );
}

// Bloc bleu clair : la carte de base du site.
export function Glass({ children, style, hover, id }) {
  return (
    <div
      id={id}
      className={hover ? "nw-glass nw-lift" : "nw-glass"}
      style={{
        borderRadius: 20,
        border: "1px solid #dde8fb",
        background: "#f4f8ff",
        boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function avecFleche(children) {
  if (typeof children === "string" && children.trim().endsWith("→")) {
    return (
      <>
        {children.trim().slice(0, -1).trim()} <span className="nw-fleche">→</span>
      </>
    );
  }
  return children;
}

export function BtnLink({ href, children }) {
  return (
    <Link
      href={href}
      className="nw-btn-lien"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "11px 16px",
        borderRadius: 12,
        border: "1px solid #dbe3ee",
        background: "#ffffff",
        fontWeight: 600,
        fontSize: 15,
        whiteSpace: "nowrap",
        color: "#0f172a",
        textDecoration: "none",
      }}
    >
      {avecFleche(children)}
    </Link>
  );
}

export function PrimaryBtnLink({ href, children }) {
  return (
    <Link
      href={href}
      className="nw-btn-plein nw-btn-lien-plein"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "11px 18px",
        borderRadius: 12,
        border: "1px solid #2563eb",
        background: "#2563eb",
        boxShadow: "0 4px 14px rgba(37,99,235,0.22)",
        fontWeight: 700,
        fontSize: 15,
        whiteSpace: "nowrap",
        color: "#ffffff",
        textDecoration: "none",
      }}
    >
      {avecFleche(children)}
    </Link>
  );
}
