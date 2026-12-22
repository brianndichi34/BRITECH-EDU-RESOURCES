/**
 * Dashboard quick-action card colours & animation — admin-controlled,
 * server-persisted in site_settings (key "dashboard_cards") and read by
 * the teacher Home dashboard so every teacher sees the admin's choice.
 */
export type DashboardCardTheme = "rainbow" | "blue-teal" | "warm" | "pastel" | "static";
export type DashboardCardSpeed = "slow" | "normal" | "fast";

export type DashboardCardSettings = {
  animation: boolean;
  speed: DashboardCardSpeed;
  theme: DashboardCardTheme;
};

export const DEFAULT_DASHBOARD_CARD_SETTINGS: DashboardCardSettings = {
  animation: true,
  speed: "normal",
  theme: "rainbow",
};

export const DASHBOARD_CARD_THEMES: Array<{ value: DashboardCardTheme; label: string }> = [
  { value: "rainbow", label: "Rainbow interchange" },
  { value: "blue-teal", label: "BRITECH blue-teal" },
  { value: "warm", label: "Warm (orange, red, gold)" },
  { value: "pastel", label: "Pastel" },
  { value: "static", label: "No animation — static colours" },
];

export function normalizeDashboardCardSettings(value: unknown): DashboardCardSettings {
  const input = (value && typeof value === "object" ? value : {}) as Partial<DashboardCardSettings>;
  const theme = DASHBOARD_CARD_THEMES.some(item => item.value === input.theme)
    ? (input.theme as DashboardCardTheme)
    : DEFAULT_DASHBOARD_CARD_SETTINGS.theme;
  const speed: DashboardCardSpeed = input.speed === "slow" || input.speed === "fast" ? input.speed : "normal";
  return {
    // Static theme always wins over the animation toggle.
    animation: theme === "static" ? false : input.animation !== false,
    speed,
    theme,
  };
}

/** CSS animation duration for the colour interchange, per admin speed. */
export function dashboardCardAnimationDuration(speed: DashboardCardSpeed): string {
  return speed === "slow" ? "14s" : speed === "fast" ? "4s" : "8s";
}

/** Container classes Home/Admin preview apply to the quick-actions grid. */
export function dashboardCardContainerClass(settings: DashboardCardSettings): string {
  const normalized = normalizeDashboardCardSettings(settings);
  return [
    "quick-actions",
    `cards-theme-${normalized.theme}`,
    normalized.animation ? "cards-animated" : "cards-static",
    `cards-speed-${normalized.speed}`,
  ].join(" ");
}
