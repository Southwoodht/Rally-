"use client";
import React, { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronRight } from "lucide-react";
import { YearRecap } from "@/components/recap/YearRecap";
import type { DoublesMatch } from "@/core/doubles/elo";
import { recapYears, yearRecap } from "@/core/yearRecap";
import { yearOf } from "@/core/yearRecord";
import { COURT, FEED_CARD, FEED_TEXT_HI, FEED_TEXT_MID, body, tabular } from "@/lib/theme";

// Somebody's years, one card each, over whatever is on screen. Home's
// Christmas card, the bell and the tag on a profile all open this one.

interface Who {
  playerId: string;
  players: any[];
  matches: any[];
  doubles?: DoublesMatch[];
  clubName: string;
  /** Your own, which changes the wording and nothing else. */
  self: boolean;
}

const NONE: DoublesMatch[] = [];

export function YearCards({ playerId, players, matches, doubles = NONE, clubName, self, startYear, sport, zIndex, onBack }: Who & {
  /** Opens here; their latest year when left out. */
  startYear?: number;
  sport?: "singles" | "doubles";
  zIndex: number;
  onBack: () => void;
}) {
  const now = yearOf(Date.now());
  const years = useMemo(() => ({
    all: recapYears(playerId, matches, doubles, now),
    singles: recapYears(playerId, matches, NONE, now),
    doubles: recapYears(playerId, [], doubles, now),
  }), [playerId, matches, doubles, now]);
  // One year at a time, and only a year that is on screen: each is a replay
  // of the club's ratings.
  const load = useCallback((y: number, who: string = playerId) => yearRecap(who, y, players, matches, doubles), [playerId, players, matches, doubles]);
  const yearsOf = useCallback((who: string, kind: "singles" | "doubles") => recapYears(who, kind === "singles" ? matches : [], kind === "doubles" ? doubles : NONE, now), [matches, doubles, now]);
  const first = startYear ?? (sport ? years[sport][0] : undefined) ?? years.all[0];
  if (first == null) return null;
  return (
    <div className="sw-overlay" style={{ position: "fixed", inset: 0, zIndex, overflowY: "auto", WebkitOverflowScrolling: "touch", background: COURT }}>
      <YearRecap
        startYear={first} currentYear={now} startSport={sport} years={years.all} sportYears={years} load={load} yearsOf={yearsOf}
        me={players.find((p: any) => p.id === playerId)} self={self} players={players} clubName={clubName} onBack={onBack}
      />
    </div>
  );
}

/**
 * The tag on a profile that opens them (Sam, 2026-12-30: "like a tag on the
 * profile you can open up? On everyone's"). Any time of year. It only looks
 * up which years exist; nothing is counted until it is tapped. Nothing at
 * all for somebody with no counted match.
 *
 * Drawn on the body, not inside the profile, so it covers the profile
 * whether that is a tab, a full screen or the panel beside the Table.
 */
export function YearTag({ sport, ...who }: Who & { sport?: "singles" | "doubles" }) {
  const [open, setOpen] = useState(false);
  const { playerId, matches, doubles = NONE } = who;
  // The year it will open on, so the label never names a different one.
  const latest = useMemo(() => {
    const now = yearOf(Date.now());
    return (sport && recapYears(playerId, sport === "singles" ? matches : [], sport === "doubles" ? doubles : NONE, now)[0])
      || recapYears(playerId, matches, doubles, now)[0];
  }, [playerId, matches, doubles, sport]);
  if (latest == null) return null;
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)}
        style={{ ...tabular, display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 10px 0 12px", borderRadius: 999, border: "none", background: FEED_CARD, color: FEED_TEXT_HI, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, fontFamily: body, fontWeight: 600, fontSize: 13 }}
      >
        <CalendarDays size={15} strokeWidth={2} color={FEED_TEXT_MID} />{latest} year card<ChevronRight size={15} strokeWidth={2} color={FEED_TEXT_MID} />
      </button>
      {/* Over a profile (120), under the status strip (124) and sheets. */}
      {open && createPortal(<YearCards {...who} sport={sport} zIndex={121} onBack={() => setOpen(false)} />, document.body)}
    </>
  );
}
