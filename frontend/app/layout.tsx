import "./globals.css";
import { Inter } from "next/font/google";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Reveal from "../components/Reveal";
import Traduction from "../components/Traduction";
import Intro from "../components/marque/Intro";
import { SCRIPT_AVANT_AFFICHAGE } from "../lib/langue";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NUMEWEB – Plateforme de collaborateurs IA",
  description:
    "Vos collaborateurs IA pour la communication, le marketing, les ventes, la création de site web et la facturation électronique.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Masque la page le temps de la traduire dans la langue du visiteur */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_AVANT_AFFICHAGE }} />
      </head>
      <body className={`${inter.className} min-h-screen overflow-x-hidden`}>
        <Intro />
        <Header />
        {children}
        <Footer />
        <Reveal />
        <Traduction />
      </body>
    </html>
  );
}