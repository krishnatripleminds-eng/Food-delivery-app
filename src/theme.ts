export const colors = {
  canvas: "#F7F4EE",
  surface: "#FFFDF8",
  surfaceMuted: "#EDE8DE",
  coral: "#B74732",
  coralPressed: "#953826",
  green: "#123D32",
  greenSoft: "#DDEBCB",
  yellow: "#C9EE62",
  peach: "#F4D7B8",
  ink: "#14231D",
  muted: "#68766E",
  border: "#E5DED2",
  success: "#2F805B",
  warning: "#A5682D",
  danger: "#B74732",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 8, md: 10, lg: 14, xl: 18, pill: 999 } as const;

export const shadows = {
  card: { shadowColor: "#1F1B16", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
  floating: { shadowColor: "#1F1B16", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 },
  raised: { shadowColor: "#1F1B16", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 },
  inset: { borderColor: "#E2E1D6", borderWidth: 1 },
} as const;
