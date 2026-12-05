import "./globals.css";
import { Inter } from "next/font/google";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Reveal from "../components/Reveal";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NUMÉWEB – Plateforme IA",
  description: "Centralisez, pilotez, automatisez avec vos collaborateurs IA.",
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