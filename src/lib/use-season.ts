"use client";

import { useCallback, useEffect, useState } from "react";

import type {
  SeasonListResponse,
  SeasonSummary,
} from "@/lib/season-types";

function seasonFromUrl() {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("season");
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Loads the season registry and keeps the selected season in sync with the
 * `?season=` query parameter. Used by the live, history and squad screens.
 */
export function useSeasonSelection() {
  const [seasons, setSeasons] = useState<SeasonSummary[]>([]);
  const [activeSeason, setActiveSeason] = useState<number | null>(null);
  const [season, setSeason] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/seasons", { cache: "no-store" });

      if (!response.ok) throw new Error("Unable to load seasons");

      const data = (await response.json()) as SeasonListResponse;
      setSeasons(data.seasons);
      setActiveSeason(data.activeSeason);

      setSeason((current) => {
        if (current && data.seasons.some((row) => row.season === current)) {
          return current;
        }

        const requested = seasonFromUrl();

        if (
          requested &&
          data.seasons.some((row) => row.season === requested)
        ) {
          return requested;
        }

        return data.activeSeason;
      });

      setError("");
    } catch {
      setError("Live season data is temporarily unavailable. Retrying…");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const selectSeason = useCallback((next: number) => {
    setSeason(next);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("season", String(next));
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  return {
    seasons,
    activeSeason,
    season,
    selectSeason,
    loading,
    error,
    reload: load,
  };
}
