"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "amoled";

const NEXT_THEME: Record<ThemeMode, ThemeMode> = {
  light: "dark",
  dark: "amoled",
  amoled: "light",
};

export const THEME_LABELS: Record<ThemeMode, string> = {
  light: "Terang",
  dark: "Gelap",
  amoled: "AMOLED",
};

interface ThemeContextValue {
  theme: ThemeMode;
  cycleTheme: (triggerEl?: HTMLElement | null) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  cycleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("rw-theme") as ThemeMode | null;
      if (saved && ["light", "dark", "amoled"].includes(saved)) {
        setTheme(saved);
        document.documentElement.setAttribute("data-theme", saved);
      } else {
        document.documentElement.setAttribute("data-theme", "light");
      }
      document.documentElement.style.background = "";
    } catch {
      document.documentElement.setAttribute("data-theme", "light");
    }
  }, []);

  const cycleTheme = (triggerEl?: HTMLElement | null) => {
    const next = NEXT_THEME[theme];
    const apply = () => {
      setTheme(next);
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("rw-theme", next);
      } catch {
        // ignore storage errors
      }
    };

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (docWithVT.startViewTransition && !reducedMotion && triggerEl) {
      const r = triggerEl.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const transition = docWithVT.startViewTransition(apply);
      transition.ready
        .then(() => {
          const R = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${R}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 550,
              easing: "ease-in-out",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        })
        .catch(() => {});
    } else {
      apply();
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
