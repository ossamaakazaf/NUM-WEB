import "./globals.css";
import { Inter } from "next/font/google";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Reveal from "../components/Reveal";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NUMÉWEB – Plateforme de collaborateurs IA",
  description:
    "Vos collaborateurs IA pour la communication, le marketing, les ventes, la création de site web et la facturation électronique conforme à la réforme 2026.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={`${inter.className} min-h-screen overflow-x-hidden`}>
        <Header />
        {children}
        <Footer />
        <Reveal />
      </body>
    </html>
  );
}