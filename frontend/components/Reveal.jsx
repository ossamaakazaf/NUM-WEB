"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Fait apparaître en douceur les blocs situés sous la ligne de flottaison.
export default function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("nw-visible");
            obs.unobserve(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.05 }
    );
    const t = setTimeout(() => {
      document.querySelectorAll("main .nw-glass").forEach((el) => {
        if (el.closest(".nw-reveal")) return;
        if (el.getBoundingClientRect().top > window.innerHeight) {
          el.classList.add("nw-reveal");
          obs.observe(el);
        }
      });
    }, 50);
    return () => {
      clearTimeout(t);
      obs.disconnect();
    };
  }, [pathname]);

  return null;
}
