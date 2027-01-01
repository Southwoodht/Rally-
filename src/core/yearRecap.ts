import { doublesHistory } from "./doubles/profile";
import type { DoublesMatch } from "./doubles/elo";
import { GLICKO_PROVISIONAL_RD, glickoStandings } from "./glicko";
import { countsAsPlayed, isLegacy } from "./matchStatus";
import { opponentStrength } from "./official";
import { pickNemesis, topRivals, type H2HRecord } from "./rivals";
import { orientToWinner, parseSets, type SetScore } from "./sets";
import { yearOf } from "./yearRecord";
import { yearScores, type YearScores } from "./yearScores";

/**
 * Your year on one card (Sam, 2026-12-30: "a card of your year... maybe it
 * shows on 25th December. Then any games in between to new year can auto be
 * added").
 *
 * NOTHING IS STORED. The recap is counted from the matches every time it is
 * drawn, which is the whole of "auto added": a game played on the 28th is in
 * it as soon as it is logged, a December game logged in January still
 * lands in the right year, and a corrected result corrects the recap.
 *
 * Counted by the same rules as everything else: countsAsPlayed only (so no
 * legacy, short or disputed results), the calendar year in UK time, win rate
 * as wins over matches played. Carried-in records have no date, so they
 * belong to no year. Singles and doubles are never added together.
 */

/** First day it shows: 25 December. */
const FROM_DAY = 25;

export interface RecapWindow {
  year: number;
  /** Still the year itself, so new games are still joining. */
  open: boolean;
}

/** Which year's recap is on show now, or null. 25 December to 31 January,
 *  by the clock in the UK: January is when most people will see it. */
export function recapWindow(now: number = Date.now()): RecapWindow | null {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const month = get("month");
  if (month === 12 && get("day") >= FROM_DAY) return { year: get("year"), open: true };
  if (month === 1) return { year: get("year") - 1, open: false };
  return null;
}

type Outcome = "W" | "D" | "L";

/** One counted match, from the player's side. */
export interface YearMatch {
  id: string; date: number; o: Outcome;
  /** Whoever is known of the other side, and their own partner in doubles. */
  opponents: string[]; partner: string | null;
  /** The player's games first, "6-2, 6-3". Null without a usable score. */
  score: string | null;
  /** Singles, and only when the year's rating is shown. */
  ratingChange: number | null;
}

export interface YearSide {
  /** Everything the numbers below are counted from, oldest first. */
  matches: YearMatch[];
  bestRunIds: string[];
  w: number; d: number; l: number; played: number;
  /** Wins over played, and wins plus draws over played, as whole percents. */
  winRate: number; unbeatenRate: number;
  /** Longest run of wins inside the year. */
  bestRun: number;
  /** Last five of the year, oldest first. */
  form: Outcome[];
  /** Everyone faced, by who leads over the year alone. */
  ahead: H2HRecord[]; level: H2HRecord[]; behind: H2HRecord[];
  mostPlayed: H2HRecord | null;
  nemesis: H2HRecord | null;
  /** 0-11; the earlier month on a tie. */
  busiestMonth: { month: number; played: number } | null;
  /** Sets, games, 6-0s... Null when no match had a usable score. */
  scores: YearScores | null;
}

export interface YearRecap {
  year: number;
  singles: YearSide | null;
  doubles: (YearSide & { partner: H2HRecord | null }) | null;
  /** The singles year before, for "up from 28". Null when they didn't play. */
  before: { played: number; winRate: number } | null;
  bestWin: { matchId: string; opponentId: string; date: number } | null;
  /** People met in an earlier year and never beaten until this one. */
  firstWins: string[];
  /** The matches those came in. */
  firstWinIds: string[];
  /** Club place at the end of the year (today, while it is still running). */
  place: { place: number; of: number; table: Array<{ id: string; place: number; rating: number }> } | null;
  /** Everyone with a place in that table, best first, whether or not this
   *  player has one. */
  ranked: string[];
  /** What the year did to the Table's rating. Null while the ± is too wide
   *  for the number to mean much. */
  ratingChange: number | null;
  /** That rating when the year ended (or now), once its own ± is narrow enough. */
  rating: number | null;
}

export const monthOf = (ts: number): number =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "numeric" }).format(new Date(ts))) - 1;

const total = (r: H2HRecord) => r.w + r.d + r.l;

/** Tally per person, from rows of (who, outcome). */
function tally(rows: Array<{ id: string; o: Outcome }>): H2HRecord[] {
  const by: Record<string, H2HRecord> = {};
  for (const { id, o } of rows) {
    const r = (by[id] = by[id] || { id, w: 0, d: 0, l: 0 });
    if (o === "W") r.w++; else if (o === "D") r.d++; else r.l++;
  }
  return Object.values(by);
}

/** Rows oldest first. */
function sideOf(rows: Array<{ id: string; date: number; o: Outcome; opponents: string[]; partner?: string | null; sets: SetScore[] | null }>): YearSide | null {
  const played = rows.length;
  if (!played) return null;
  let w = 0, d = 0, l = 0, bestRun = 0;
  let run: string[] = [], bestRunIds: string[] = [];
  const months = new Array(12).fill(0);
  for (const r of rows) {
    if (r.o === "W") { w++; run.push(r.id); if (run.length > bestRun) { bestRun = run.length; bestRunIds = run.slice(); } }
    else { run = []; if (r.o === "D") d++; else l++; }
    months[monthOf(r.date)]++;
  }
  const people = tally(rows.flatMap((r) => r.opponents.map((id) => ({ id, o: r.o }))));
  const top = Math.max(...months);
  return {
    w, d, l, played, bestRun, bestRunIds,
    matches: rows.map((r) => ({
      id: r.id, date: r.date, o: r.o, opponents: r.opponents, partner: r.partner ?? null, ratingChange: null,
      score: r.sets && r.sets.length ? r.sets.map((s) => `${s.a}-${s.b}`).join(", ") : null,
    })),
    winRate: Math.round((w / played) * 100),
    unbeatenRate: Math.round(((w + d) / played) * 100),
    form: rows.slice(-5).map((r) => r.o),
    ahead: people.filter((r) => r.w > r.l).sort((a, b) => total(b) - total(a) || (b.w - b.l) - (a.w - a.l)),
    level: people.filter((r) => r.w === r.l).sort((a, b) => total(b) - total(a)),
    behind: people.filter((r) => r.l > r.w).sort((a, b) => (b.l - b.w) - (a.l - a.w) || total(b) - total(a)),
    mostPlayed: topRivals(people, 1)[0] || null,
    nemesis: pickNemesis(people),
    busiestMonth: { month: months.indexOf(top), played: top },
    scores: yearScores(rows),
  };
}

/** The score with the player's games first, or null when there isn't one or
 *  it contradicts the result. */
function myScore(m: any, playerId: string): SetScore[] | null {
  const raw = parseSets(m.score);
  const sets = raw && orientToWinner(raw, m.winner);
  if (!sets) return null;
  return m.p1 === playerId ? sets : sets.map((s) => ({ a: s.b, b: s.a }));
}

/** Doubles keeps its sets in their own column, team A's games first. */
function doublesScore(m: any, onA: boolean): SetScore[] | null {
  const sets: SetScore[] = Array.isArray(m.sets) ? m.sets : [];
  return sets.length ? (onA ? sets : sets.map((s) => ({ a: s.b, b: s.a }))) : null;
}

/** Every year they have a counted game in, newest first, up to `upTo`: one
 *  card each. Legacy results don't make a year; they are in no record. */
export function recapYears(playerId: string, matches: any[], doubles: DoublesMatch[], upTo: number): number[] {
  const years = new Set<number>();
  for (const m of matches || []) if ((m.p1 === playerId || m.p2 === playerId) && m.winner && countsAsPlayed(m)) years.add(yearOf(m.date));
  for (const r of doublesHistory(doubles || [], { deltas: [] } as any, playerId)) years.add(yearOf(r.match.playedAt));
  return Array.from(years).filter((y) => y <= upTo).sort((a, b) => b - a);
}

/** Matches to hold a place in the club, as on the all-time Table. */
const PLACE_MIN_GAMES = 5;

export function yearRecap(
  playerId: string, year: number, players: any[], matches: any[],
  doubles: DoublesMatch[] = [], now: number = Date.now(),
): YearRecap | null {
  const byId: Record<string, any> = {};
  (players || []).forEach((p) => { byId[p.id] = p; });
  const opp = (m: any): string => (m.p1 === playerId ? m.p2 : m.p1);
  const outcome = (m: any): Outcome =>
    m.winner === "draw" ? "D" : (m.winner === "p1") === (m.p1 === playerId) ? "W" : "L";

  const everMine = (matches || []).filter((m) => (m.p1 === playerId || m.p2 === playerId) && m.winner && byId[opp(m)]);
  const mine = everMine.filter((m) => countsAsPlayed(m))
    .sort((a, b) => a.date - b.date || (a.loggedAt || 0) - (b.loggedAt || 0));
  const inYear = mine.filter((m) => yearOf(m.date) === year);
  const singles = sideOf(inYear.map((m) => ({ id: m.id, date: m.date, o: outcome(m), opponents: [opp(m)], sets: myScore(m, playerId) })));

  // Deltas are only for ratings, which the recap doesn't show for doubles.
  const dRows = doublesHistory(doubles || [], { deltas: [] } as any, playerId)
    .filter((r) => yearOf(r.match.playedAt) === year).reverse();
  const upper = (o: string) => o.toUpperCase() as Outcome;
  const dSide = sideOf(dRows.map((r) => ({
    id: r.match.id, date: r.match.playedAt, o: upper(r.outcome),
    sets: doublesScore(r.match, r.onA), partner: r.partner,
    opponents: r.opponents.filter((id): id is string => !!id && !!byId[id]),
  })));
  const partners = tally(dRows.filter((r) => r.partner && byId[r.partner]).map((r) => ({ id: r.partner as string, o: upper(r.outcome) })));
  const doublesSide = dSide ? { ...dSide, partner: topRivals(partners, 1)[0] || null } : null;

  if (!singles && !doublesSide) return null;

  const out: YearRecap = { year, singles, doubles: doublesSide, before: null, bestWin: null, firstWins: [], firstWinIds: [], place: null, ranked: [], ratingChange: null, rating: null };
  if (!singles) return out;

  const last = mine.filter((m) => yearOf(m.date) === year - 1);
  if (last.length) out.before = { played: last.length, winRate: Math.round((last.filter((m) => outcome(m) === "W").length / last.length) * 100) };

  // Best win: the measure Best wins on the profile uses, newest on a tie.
  const { strength } = opponentStrength(players, matches);
  let best = -Infinity;
  for (const m of inYear) {
    if (outcome(m) !== "W") continue;
    const v = strength(opp(m), m.date);
    const s = Number.isFinite(v) ? v : -Infinity;
    if (!out.bestWin || s >= best) { best = s; out.bestWin = { matchId: m.id, opponentId: opp(m), date: m.date }; }
  }

  // A legacy win counts as having beaten them: "first ever" has to be true.
  const met = new Set<string>(), beaten = new Set<string>();
  for (const m of everMine) {
    if (!(countsAsPlayed(m) || isLegacy(m)) || yearOf(m.date) >= year) continue;
    met.add(opp(m));
    if (outcome(m) === "W") beaten.add(opp(m));
  }
  for (const m of inYear) {
    const o = opp(m);
    if (outcome(m) === "W" && met.has(o) && !beaten.has(o)) { beaten.add(o); out.firstWins.push(o); out.firstWinIds.push(m.id); }
  }

  // The Table as it stood when the year ended, or stands now.
  const upTo = (matches || []).filter((m) => yearOf(m.date) <= year);
  const at = Math.min(now, Date.UTC(year + 1, 0, 1));
  const recent = new Set<string>();
  for (const m of upTo) if (countsAsPlayed(m) && m.date >= at - 365 * 86400000) { recent.add(m.p1); recent.add(m.p2); }
  const st = glickoStandings(players, upTo, { minGames: PLACE_MIN_GAMES, now: at, eligible: (id) => recent.has(id) && !byId[id]?.inactive });
  out.ranked = Object.keys(st.place).sort((a, b) => st.place[a] - st.place[b]);
  if (st.status[playerId] === "placed") out.place = {
    place: st.place[playerId], of: st.of,
    table: Object.keys(st.place).map((id) => ({ id, place: st.place[id], rating: Math.round(st.table.rating[id]) })).sort((a, b) => a.place - b.place),
  };
  const from = st.table.before[inYear[0].id]?.[playerId];
  const to = st.table.after[inYear[inYear.length - 1].id]?.[playerId];
  if (to && to.rd <= GLICKO_PROVISIONAL_RD) out.rating = Math.round(to.rating);
  if (from && to && from.rd <= GLICKO_PROVISIONAL_RD && to.rd <= GLICKO_PROVISIONAL_RD) {
    out.ratingChange = Math.round(to.rating) - Math.round(from.rating);
  }
  // Behind the rating tile, whether or not the year's total is worth saying.
  if (out.rating != null) {
    for (const m of singles.matches) {
      const b = st.table.before[m.id]?.[playerId], a = st.table.after[m.id]?.[playerId];
      if (a && b) m.ratingChange = Math.round(a.rating) - Math.round(b.rating);
    }
  }
  return out;
}
