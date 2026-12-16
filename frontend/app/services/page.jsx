import { Container, Kicker, Glass, PrimaryBtnLink, BtnLink } from "../../components/Ui";
import { SERVICES } from "../../lib/services";

export default function ServicesPage() {
  return (
    <main>
      <Container>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <Kicker>Collaborateurs IA</Kicker>
          <h1
            style={{
              fontSize: "clamp(32px, 6vw, 46px)",
              fontWeight: 800,
              margin: "0 0 12px",
              lineHeight: 1.12,
              color: "#0f172a",
            }}
          >
            Vos collaborateurs IA, <span className="nw-accent">pôle par pôle</span>
          </h1>
          <p
            style={{
              maxWidth: 940,
              margin: "0 auto",
              opacity: 0.9,
              lineHeight: 1.7,
            }}
          >
            NUMÉWEB réunit {SERVICES.length} pôles et {SERVICES.reduce((n, s) => n + s.people.length, 0)} collaborateurs
            IA spécialisés : communication, marketing, ventes, facturation électronique, relation client… Chaque pôle
            travaille pour vous depuis la même plateforme.
          </p>
        </div>

        <div className="nw-services-grid">
          {SERVICES.map((service) => (
            <Glass
              hover
              key={service.slug}
              style={{
                padding: 20,
                borderRadius: 24,
                position: "relative",
                overflow: "hidden",
                background:
                  "linear-gradient(180deg, #ffffff, #ffffff)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `radial-gradient(circle at top left, ${service.accent.soft}, transparent 38%)`,
                  pointerEvents: "none",
                }}
              />

              <div style={{ position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    display: "inline-flex",
                    padding: "7px 12px",
                    borderRadius: 999,
                    border: "1px solid rgba(15,23,42,0.08)",
                    background: "#f5f9ff",
                    fontSize: 12,
                    fontWeight: 800,
                    marginBottom: 12,
                  }}
                >
                  {service.name}
                </div>

                <h2
                  style={{
                    margin: "0 0 8px",
                    fontSize: "clamp(24px, 4vw, 28px)",
                    fontWeight: 800,
                  }}
                >
                  {service.name}
                </h2>

                <p style={{ margin: "0 0 14px", opacity: 0.9, lineHeight: 1.65 }}>
                  {service.short}
                </p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                  {service.people.map((person) => (
                    <span
                      key={person.prenom}
                      style={{
                        padding: "7px 10px",
                        borderRadius: 999,
                        border: "1px solid rgba(15,23,42,0.08)",
                        background: "#ffffff",
                        fontSize: 12,
                      }}
                    >
                      {person.prenom}
                    </span>
                  ))}
                </div>

                <div className="nw-btn-row">
                  <PrimaryBtnLink href={`/services/${service.slug}`}>
                    Découvrir le service →
                  </PrimaryBtnLink>
                  {service.outil ? (
                    <BtnLink href={service.outil.href}>{service.outil.label} →</BtnLink>
                  ) : (
                    <BtnLink href="/abonnements">Voir les abonnements →</BtnLink>
                  )}
                </div>
              </div>
            </Glass>
          ))}
        </div>

        <div style={{ textAlign: "center", marginTop: 50, opacity: 0.7, fontSize: 13 }}>
          Tous les pôles sont au même niveau : activez ceux dont votre entreprise a besoin.
        </div>
      </Container>
    </main>
  );
}