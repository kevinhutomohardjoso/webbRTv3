"use client";

import React from "react";
import { THEME_LABELS, useTheme } from "./ThemeProvider";
import { Icon } from "./ui/Icon";

export function ThemeToggleButton({
  variant = "outline",
}: {
  variant?: "outline" | "hero";
}) {
  const { theme, cycleTheme } = useTheme();
  const iconName =
    theme === "light" ? "sun" : theme === "dark" ? "moon" : "moon-stars";

  return (
    <button
      type="button"
      onClick={(e) => cycleTheme(e.currentTarget)}
      aria-label={`Ganti tema, sekarang ${THEME_LABELS[theme]}`}
      title={`Ganti tema (${THEME_LABELS[theme]})`}
      className={variant === "hero" ? "b o" : "seg"}
      style={{
        width: 44,
        minHeight: 44,
        padding: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Icon name={iconName} size={18} />
    </button>
  );
}
