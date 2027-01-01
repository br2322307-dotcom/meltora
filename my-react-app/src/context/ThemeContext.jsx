import { useEffect, useMemo } from "react";
import {
  DEFAULT_SITE_CONFIG,
  FONT_FAMILY_MAP,
  SEASONAL_THEME_PRESETS,
  ThemeContext,
} from "./themePresets";
import { isLightHex } from "./luxuryThemeCatalog";

export default function ThemeProvider({ siteConfig, children }) {
  const mergedTheme = useMemo(
    () => ({
      ...DEFAULT_SITE_CONFIG,
      ...(siteConfig && typeof siteConfig === "object" ? siteConfig : {}),
    }),
    [siteConfig]
  );

  // Sync React-owned theme state to root CSS custom properties for zero-lag global theming
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const radius = Math.max(10, Math.min(32, Number(mergedTheme.cardRadius ?? 24)));
    const fontStack = FONT_FAMILY_MAP[mergedTheme.fontFamily] || FONT_FAMILY_MAP.poppins;
    const headerLight = isLightHex(mergedTheme.headerBgStart);
    const waLight = isLightHex(mergedTheme.waBannerBgStart);
    const goldContrastText = isLightHex(mergedTheme.accentGold) ? "#1F140A" : "#FFFFFF";

    const varMap = {
      "--choco-deep": mergedTheme.headerBgEnd,
      "--choco-rich": mergedTheme.textPrimary,
      "--choco-mid": mergedTheme.headerBgStart,
      "--gold-primary": mergedTheme.accentGold,
      "--gold-warm": mergedTheme.accentWarm,
      "--gold-contrast-text": goldContrastText,
      "--cream-bg": mergedTheme.pageBg,
      "--cream-card": mergedTheme.surfaceCardBg,
      "--text-dark": mergedTheme.textPrimary,
      "--text-muted": mergedTheme.textMuted,
      "--border-subtle": mergedTheme.surfaceBorder,
      "--site-outer-bg": mergedTheme.pageOuterBg,
      "--site-header-start": mergedTheme.headerBgStart,
      "--site-header-end": mergedTheme.headerBgEnd,
      "--site-header-text": mergedTheme.headerText,
      "--header-pill-bg": headerLight ? "rgba(184, 130, 20, 0.12)" : "rgba(248, 202, 73, 0.2)",
      "--header-pill-text": headerLight ? mergedTheme.textPrimary : mergedTheme.accentGold,
      "--wa-banner-text": waLight ? mergedTheme.textPrimary : "#FFFFFF",
      "--wa-banner-subtext": waLight ? mergedTheme.textMuted : "rgba(255, 255, 255, 0.88)",
      "--site-footer-start": mergedTheme.footerBgStart,
      "--site-footer-end": mergedTheme.footerBgEnd,
      "--site-footer-text": mergedTheme.footerText,
      "--site-card-radius": `${radius}px`,
      "--font-main": fontStack,
    };

    Object.entries(varMap).forEach(([k, v]) => {
      if (v) root.style.setProperty(k, String(v));
    });
  }, [mergedTheme]);

  const contextValue = useMemo(
    () => ({
      theme: mergedTheme,
      presets: SEASONAL_THEME_PRESETS,
    }),
    [mergedTheme]
  );

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
}
