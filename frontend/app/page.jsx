"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Container, Glass, PrimaryBtnLink, BtnLink } from "../components/Ui";
import { useSession } from "../lib/compte";
import HeroMockup from "../components/home/HeroMockup";
import { TitreSection, BandeauOutils, Bento, Chiffres, Etapes, Faq, AppelFinal } from "../components/home/Sections";
import { SERVICES } from "../lib/services";
import Image from "next/image";

export default function HomePage() {
  const session = useSession();
  const [activeSlug, setActiveSlug] = useState(SERVICES[0]?.slug || "marketing");
  const active = SERVICES.find((s) => s.slug === activeSlug) || SERVICES[0];
  const panelRef = useRef(null);
  const nbCollaborateurs = SERVICES.reduce((n, s) => n + s.people.length, 0);

  function selectService(slug) {
    setActiveSlug(slug);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    });
  }

  return (
    <main className="nw-accueil">
      {/* HÉROS */}
      <section className="nw-hero">
        <div className="nw-hero-grille" aria-hidden="true" />
        <div className="nw-hero-contenu">
          <Link href="/facturation-electronique" className="nw-annonce">
            <span className="nw-annonce-tag">Réforme 2026</span>
            La facturation électronique est intégrée à NUMÉWEB
            <span className="nw-fleche" aria-hidden="true">→</span>
          </Link>
          <h1>
            Votre équipe de
            <br />
            <span className="nw-glow">collaborateurs IA</span>
          </h1>
          <p className="nw-hero-texte">
            NUMÉWEB est la plateforme d’assistants IA spécialisés de votre entreprise : communication, marketing, ventes,
            relation client, création de site web… et la facturation électronique conforme à la réforme 2026, transmise via
            une plateforme agréée partenaire.
          </p>
          <div className="nw-hero-actions">
            {/* Visiteur : création du compte ; déjà connecté : ses factures */}
            <PrimaryBtnLink href={session ? "/factures" : "/inscription"}>
              {session ? "Mon espace factures →" : "Commencer maintenant →"}
            </PrimaryBtnLink>
            <BtnLink href="/services">Découvrir les collaborateurs IA</BtnLink>
          </div>
          <div className="nw-hero-points">
            <span>✓ {nbCollaborateurs} collaborateurs IA</span>
            <span>✓ Facturation électronique intégrée</span>
            <span>✓ Sans compétence technique</span>
          </div>
        </div>
        <HeroMockup />
      </section>

      <BandeauOutils />

      <Container>
        <Bento />
        <Chiffres />
      </Container>

      {/* =========================
          2) SERVICES (preview)
      ========================== */}
      <Container>
        <TitreSection
          kicker="Collaborateurs IA"
          titre="Un pôle de collaborateurs IA pour chaque métier"
          texte="Communication, marketing, ventes, facturation électronique, relation client… Choisissez un pôle pour découvrir ses assistants et ce qu’ils font pour vous."
        />

        <div
          className="no-scrollbar"
          style={{
            display: "flex",
            gap: 10,
            overflowX: "auto",
            padding: "6px 2px 14px",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
          role="tablist"
          aria-label="Services NUMÉWEB"
        >
          {SERVICES.map((s) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => selectService(s.slug)}
              style={{
                padding: "10px 12px",
                borderRadius: 14,
                border: s.slug === activeSlug ? "1px solid rgba(37,99,235,0.4)" : "1px solid rgba(15,23,42,0.08)",
                background: s.slug === activeSlug ? "rgba(37,99,235,0.096)" : "#ffffff",
                fontWeight: 800,
                fontSize: 13,
                color: "#0f172a",
                cursor: "pointer",
                boxShadow: s.slug === activeSlug ? "0 0 22px rgba(37,99,235,0.096)" : "none",
                whiteSpace: "nowrap",
              }}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div ref={panelRef} />

        <Glass style={{ padding: 18, borderRadius: 24 }}>
          <div className="nw-home-2col" style={{ display: "grid", gridTemplateColumns: "0.95fr 1.05fr", gap: 18, alignItems: "center" }}>
            {/* Visuel composite des 3 personnes */}
<div
  style={{
    position: "relative",
    minHeight: 560,
    borderRadius: 28,
    overflow: "hidden",
    background:
      "radial-gradient(95% 78% at 50% 18%, rgba(37,99,235,0.192), rgba(0,0,0,0) 72%)",
  }}
  aria-label={`Équipe ${active?.name || ""}`}
>
  {/* fond techno léger */}
  <div
    style={{
      position: "absolute",
      inset: 0,
      background:
        "linear-gradient(rgba(15,23,42,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.08) 1px, transparent 1px)",
      backgroundSize: "24px 24px",
      opacity: 0.55,
      pointerEvents: "none",
    }}
  />

  {/* halo principal */}
  <div
    style={{
      position: "absolute",
      inset: 0,
      background:
        "radial-gradient(circle at 50% 24%, rgba(37,99,235,0.16), transparent 42%)",
      pointerEvents: "none",
    }}
  />

  {/* halo bas */}
  <div
    style={{
      position: "absolute",
      left: "18%",
      right: "18%",
      bottom: 40,
      height: 80,
      borderRadius: 999,
      background: "rgba(37,99,235,0.08)",
      filter: "blur(26px)",
      pointerEvents: "none",
    }}
  />

  {/* ligne lumineuse */}
  <div
    style={{
      position: "absolute",
      left: "10%",
      right: "10%",
      bottom: 92,
      height: 1,
      background:
        "linear-gradient(90deg, transparent, rgba(37,99,235,0.336), transparent)",
      pointerEvents: "none",
    }}
  />

  {/* collaborateur gauche */}
  {active?.people?.[1] && (
    <>
      <div
        style={{
          position: "absolute",
          left: "2%",
          bottom: -6,
          width: "34%",
          height: 470,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          zIndex: 3,
        }}
      >
        <Image
          width={427} height={640}
          src={active.people[1].file}
          alt={active.people[1].prenom}
          style={{
            maxHeight: "100%",
            maxWidth: "100%",
            width: "auto",
            height: "100%",
            objectFit: "contain",
            filter: "drop-shadow(0 18px 34px rgba(15,23,42,0.07))",
            transform: "scale(1.16)",
            transformOrigin: "bottom center",
          }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: 20,
          bottom: 20,
          zIndex: 7,
          padding: "8px 12px",
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 800,
          background: "#ffffff",
          border: "1px solid rgba(15,23,42,0.08)",
          backdropFilter: "blur(10px)",
          boxShadow: "0 0 24px rgba(37,99,235,0.096)",
        }}
      >
        {active.people[1].prenom}
      </div>
    </>
  )}

  {/* manager centre */}
  {active?.people?.[0] && (
    <>
      <div
        style={{
          position: "absolute",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: -10,
          width: "42%",
          height: 520,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          zIndex: 5,
        }}
      >
        <Image
          width={427} height={640}
          src={active.people[0].file}
          alt={active.people[0].prenom}
          style={{
            maxHeight: "100%",
            maxWidth: "100%",
            width: "auto",
            height: "100%",
            objectFit: "contain",
            filter: "drop-shadow(0 28px 48px rgba(15,23,42,0.07))",
            transform: "scale(1.2)",
            transformOrigin: "bottom center",
          }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: 20,
          zIndex: 7,
          padding: "8px 12px",
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 800,
          background: "#ffffff",
          border: "1px solid rgba(37,99,235,0.24)",
          backdropFilter: "blur(10px)",
          boxShadow: "0 0 28px rgba(37,99,235,0.144)",
        }}
      >
        {active.people[0].prenom}
      </div>
    </>
  )}

  {/* collaborateur droite */}
  {active?.people?.[2] && (
    <>
      <div
        style={{
          position: "absolute",
          right: "2%",
          bottom: -6,
          width: "34%",
          height: 470,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          zIndex: 3,
        }}
      >
        <Image
          width={427} height={640}
          src={active.people[2].file}
          alt={active.people[2].prenom}
          style={{
            maxHeight: "100%",
            maxWidth: "100%",
            width: "auto",
            height: "100%",
            objectFit: "contain",
            filter: "drop-shadow(0 18px 34px rgba(15,23,42,0.07))",
            transform: "scale(1.16)",
            transformOrigin: "bottom center",
          }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          right: 20,
          bottom: 20,
          zIndex: 7,
          padding: "8px 12px",
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 800,
          background: "#ffffff",
          border: "1px solid rgba(15,23,42,0.08)",
          backdropFilter: "blur(10px)",
          boxShadow: "0 0 24px rgba(37,99,235,0.096)",
        }}
      >
        {active.people[2].prenom}
      </div>
    </>
  )}
</div>

            {/* Texte */}
            <div>
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: 24 }}>{active?.name}</h3>
              <p style={{ margin: "8px 0 0", opacity: 0.9, lineHeight: 1.65 }}>{active?.long || active?.short}</p>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                {(active?.kpis || []).slice(0, 6).map((k) => (
                  <span
                    key={k}
                    style={{
                      padding: "7px 10px",
                      borderRadius: 999,
                      border: "1px solid rgba(15,23,42,0.08)",
                      background: "#ffffff",
                      fontSize: 12,
                      opacity: 0.92,
                    }}
                  >
                    {k}
                  </span>
                ))}
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                <PrimaryBtnLink href={`/services/${active?.slug}`}>Voir le service →</PrimaryBtnLink>
                {active?.outil && <BtnLink href={active.outil.href}>{active.outil.label} →</BtnLink>}
                <BtnLink href="/services">Tous les services →</BtnLink>
              </div>

              <div style={{ marginTop: 12, opacity: 0.86, fontSize: 13, lineHeight: 1.65 }}>
                <strong style={{ color: "#2563eb" }}>Collaborateurs :</strong>{" "}
                {active?.people?.map((p) => p.prenom).join(" · ")}
              </div>
            </div>
          </div>
        </Glass>
      </Container>


      <Container>
        <Etapes />
        <Faq />
        <AppelFinal />
      </Container>
    </main>
  );
}
