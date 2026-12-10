/**
 * Season configuration.
 *
 * From Season 13 onwards every season lives in the same season-scoped tables
 * (`Season*`) and is isolated by the `season` column. The newest season is
 * editable; every older season is a read-only archive.
 */
export const LEGACY_SEASON = 13;
export const DEFAULT_SEASON = 14;

export const MAX_SQUAD_SIZE = 5;
export const DEFAULT_PURSE = 30;

export const BID_INCREMENT = 1;

export const PLAYER_CATEGORIES = [
  "DIAMOND",
  "GOLD",
  "SILVER",
  "COPPER",
] as const;

export type PlayerCategory = (typeof PLAYER_CATEGORIES)[number];

export const CATEGORY_COLORS: Record<string, string> = {
  DIAMOND: "text-blue-400",
  GOLD: "text-yellow-400",
  SILVER: "text-gray-300",
  COPPER: "text-orange-400",
};

export const CATEGORY_BADGES: Record<string, string> = {
  DIAMOND: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  GOLD: "bg-yellow-400/15 text-yellow-300 border-yellow-400/30",
  SILVER: "bg-slate-400/15 text-slate-200 border-slate-400/30",
  COPPER: "bg-orange-500/15 text-orange-300 border-orange-500/30",
};

export function categoryColor(category?: string | null) {
  if (!category) return "text-slate-300";
  return CATEGORY_COLORS[category] ?? "text-slate-300";
}

export function categoryBadge(category?: string | null) {
  if (!category) return "bg-slate-700 text-slate-200 border-slate-600";
  return (
    CATEGORY_BADGES[category] ?? "bg-slate-700 text-slate-200 border-slate-600"
  );
}

export function seasonLabel(season: number) {
  return `Season ${season}`;
}
