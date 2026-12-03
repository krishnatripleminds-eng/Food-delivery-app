export const colors = {
  canvas: "#F5F2EA",
  surface: "#FFFDF8",
  surfaceMuted: "#E8E9D7",
  coral: "#E85D3F",
  coralPressed: "#C74631",
  green: "#123D32",
  greenSoft: "#DDEBCB",
  yellow: "#C9EE62",
  peach: "#F4D7B8",
  ink: "#14231D",
  muted: "#68766E",
  border: "#E2E1D6",
  success: "#2F805B",
  warning: "#A5682D",
  danger: "#B74732",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;

export const shadows = {
  card: { shadowColor: "#18372C", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 3 },
  floating: { shadowColor: "#18372C", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 18, elevation: 5 },
  raised: { shadowColor: "#18372C", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.13, shadowRadius: 10, elevation: 3 },
  inset: { borderColor: "#E2E1D6", borderWidth: 1 },
} as const;
