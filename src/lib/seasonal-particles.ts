import type { SeasonalCampaignKey } from "@/lib/seasonal-campaign";

export type SeasonalParticleShape =
  | "bokeh"
  | "sun-glint"
  | "maple-leaf"
  | "sakura-blossom"
  | "snowflake"
  | "ice-crystal"
  | "bat"
  | "glow"
  | "star";

type SeasonalParticleTheme = {
  shapes: readonly SeasonalParticleShape[];
  colors: readonly string[];
  count: { mobile: number; desktop: number };
};

const themes: Record<SeasonalCampaignKey, SeasonalParticleTheme> = {
  spring: {
    shapes: ["sakura-blossom", "maple-leaf", "bokeh"],
    colors: ["#F3BBC8", "#F6D998", "#CFDDB7", "#D9C6EB", "#E9A9B6"],
    count: { mobile: 42, desktop: 72 },
  },
  summer: {
    shapes: ["sun-glint", "bokeh"],
    colors: ["#F4D276", "#F7B86A", "#FFF0B2"],
    count: { mobile: 36, desktop: 64 },
  },
  autumn: {
    shapes: ["maple-leaf"],
    colors: ["#C85B3D", "#D98749", "#B34F3F", "#E2A95D"],
    count: { mobile: 28, desktop: 46 },
  },
  winter: {
    shapes: ["snowflake", "ice-crystal"],
    colors: ["#C2DFEE", "#86BAD4", "#F7FCFF", "#D4C58F"],
    count: { mobile: 50, desktop: 88 },
  },
  halloween: {
    shapes: ["bat", "glow"],
    colors: ["#E57846", "#BC7BCE", "#E8A04E", "#6D4A77"],
    count: { mobile: 30, desktop: 48 },
  },
  christmas: {
    shapes: ["snowflake", "star"],
    colors: ["#FFF6D8", "#D1A347", "#D3EAF2", "#B85D61"],
    count: { mobile: 48, desktop: 82 },
  },
};

export function getSeasonalParticleTheme(campaign: SeasonalCampaignKey): SeasonalParticleTheme {
  return themes[campaign];
}

export function getSeasonalParticleRadiusRange(
  shape: SeasonalParticleShape,
  campaign: SeasonalCampaignKey,
): readonly [number, number] {
  if (shape === "maple-leaf") return campaign === "autumn" ? [6.5, 9.5] : [4.5, 6.5];
  if (shape === "sakura-blossom") return [3.8, 5.8];
  if (shape === "bat") return [5, 7.5];
  if (shape === "snowflake" || shape === "ice-crystal" || shape === "sun-glint" || shape === "star") {
    return [3.4, 5.4];
  }
  return [2, 3.8];
}
