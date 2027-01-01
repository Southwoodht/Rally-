import type { H2HRecord } from "./rivals";
import { monthOf, type YearMatch, type YearRecap, type YearSide } from "./yearRecap";
import type { MatchScore } from "./yearScores";

/**
 * What is behind each number on a year card (Sam, 2026-12-30: "if I click it
 * it shows who and when"). Every list is cut from the very matches the number
 * was counted from, so a "16" always opens sixteen rows (tested).
 */
export type YearList =
  | "played" | "won" | "drawn" | "lost" | "winRate" | "unbeaten" | "form" | "run" | "month"
  | "sets" | "games" | "bagelsWon" | "bagelsLost" | "tiebreaks" | "deciders" | "biggest" | "closest"
  | "bestWin" | "firstWins" | "rating" | "place" | "people" | "headToHead"
  | { with: string } | { partner: string } | { among: string[]; title: string };

/** Record in the matches against any of these people: one match, one result,
 *  even with two of them over the net. Null when there were none. */
export function recordAmong(side: YearSide, ids: string[]): { w: number; d: number; l: number } | null {
  const list = side.matches.filter((m) => m.opponents.some((id) => ids.includes(id)));
  const n = (o: string) => list.filter((m) => m.o === o).length;
  return list.length ? { w: n("W"), d: n("D"), l: n("L") } : null;
}

/** Everyone both of them played in these years, never each other. Most
 *  played first. */
export function commonOpponents(a: YearSide, b: YearSide, not: string[]): string[] {
  const count = (side: YearSide, id: string) => side.matches.filter((m) => m.opponents.includes(id)).length;
  const ids = Array.from(new Set(a.matches.flatMap((m) => m.opponents)));
  return ids.filter((id) => !not.includes(id) && count(b, id) > 0)
    .sort((x, y) => count(a, y) + count(b, y) - count(a, x) - count(b, x));
}

/**
 * Each shared opponent on their own line, and who did better against them:
 * the higher win rate, nobody when it is equal (Sam, 2027-01-01: "compare per
 * opponent, not as totals... that stops volume deciding it").
 */
export function againstEach(a: YearSide, b: YearSide, not: string[]) {
  return commonOpponents(a, b, not).map((id) => {
    const x = recordAmong(a, [id])!, y = recordAmong(b, [id])!;
    // Cross-multiplied, so 1 of 3 and 2 of 6 are exactly level.
    const gap = x.w * (y.w + y.d + y.l) - y.w * (x.w + x.d + x.l);
    return { id, a: x, b: y, better: (gap > 0 ? "a" : gap < 0 ? "b" : null) as "a" | "b" | null };
  });
}

/** The two win rates as they are printed. Whole numbers, unless that would
 *  show the same figure on both with one of them marked better. */
export function ratePair(a: { w: number; d: number; l: number }, b: { w: number; d: number; l: number }): [string, string] {
  const r = (t: typeof a) => (100 * t.w) / (t.w + t.d + t.l);
  const x = r(a), y = r(b);
  const places = Math.round(x) === Math.round(y) && Math.abs(x - y) > 1e-9 ? 1 : 0;
  return [x.toFixed(places) + "%", y.toFixed(places) + "%"];
}

/** The best three in the club that year, leaving out the two being compared
 *  so both are judged on the same people. */
export const topPlayers = (r: YearRecap, not: string[]): string[] => r.ranked.filter((id) => !not.includes(id)).slice(0, 3);

export interface ListedMatch extends YearMatch {
  /** Beside the row instead of Won / Drew / Lost: "2–0" in sets, "+12". */
  note?: string;
  /** Which way the note went; the result's own way when left out. */
  noteWay?: "W" | "D" | "L";
}

export interface YearListing {
  title: string;
  sub?: string;
  /** Newest first. */
  matches?: ListedMatch[];
  /** The club's table as the year ended. */
  table?: Array<{ id: string; place: number; rating: number }>;
  people?: H2HRecord[];
  /** People under headings: who you were ahead of, level with and behind. */
  groups?: Array<{ label: string; people: H2HRecord[] }>;
}

/** People you were ahead of, level with and behind: the year card's own three
 *  lists, counted. `balance` is ahead less behind as a share of everyone
 *  faced, so meeting more people doesn't decide it: 2 ahead and nobody behind
 *  beats 4 ahead and 2 behind. */
export function headToHeadOf(side: Pick<YearSide, "ahead" | "level" | "behind">): { ahead: number; level: number; behind: number; balance: number } {
  const ahead = side.ahead.length, behind = side.behind.length;
  const level = side.level.length, faced = ahead + level + behind;
  return { ahead, level, behind, balance: faced ? (ahead - behind) / faced : 0 };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const signed = (n: number) => (n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0");
const way = (a: number, b: number): "W" | "D" | "L" => (a > b ? "W" : a < b ? "L" : "D");

/** Null when there is nothing to show, so the number isn't a button. */
export function yearListing(r: YearRecap, sport: "singles" | "doubles", what: YearList, nameOf: (id: string) => string): YearListing | null {
  const side: YearSide | null = sport === "singles" ? r.singles : r.doubles;
  if (!side) return null;
  const all = side.matches, inYear = `in ${r.year}`;
  const made = (title: string, sub: string | undefined, list: ListedMatch[]): YearListing | null =>
    list.length ? { title, sub, matches: list.slice().reverse() } : null;
  const ids = (list: string[]) => all.filter((m) => list.includes(m.id));

  if (typeof what === "object" && "among" in what) {
    const t = recordAmong(side, what.among);
    if (!t) return null;
    const sub = `${plural(t.w + t.d + t.l, "match", "matches")} ${inYear} · ${t.w}–${t.d}–${t.l}`;
    // By person in singles; a doubles match can be against two of them, so
    // there it is the matches themselves.
    return sport === "singles"
      ? { title: what.title, sub, people: [...side.ahead, ...side.level, ...side.behind].filter((p) => what.among.includes(p.id)).sort((a, b) => b.w + b.d + b.l - a.w - a.d - a.l) }
      : made(what.title, sub, all.filter((m) => m.opponents.some((id) => what.among.includes(id))));
  }
  if (typeof what === "object") {
    const partner = "partner" in what;
    const id = "partner" in what ? what.partner : what.with;
    const list = all.filter((m) => (partner ? m.partner === id : m.opponents.includes(id)));
    const n = (o: string) => list.filter((m) => m.o === o).length;
    return made((partner ? "With " : "v ") + nameOf(id), `${plural(list.length, "match", "matches")} ${inYear} · ${n("W")}–${n("D")}–${n("L")}`, list);
  }

  /** Matches whose score has any of something, with how it went beside each. */
  const scored = (title: string, sub: string, won: (s: MatchScore) => number, lost: (s: MatchScore) => number, show?: (w: number, l: number) => string) =>
    made(title, sub, all.flatMap((m) => {
      const s = side.scores?.by[m.id];
      if (!s) return [];
      const w = won(s), l = lost(s);
      return w + l ? [{ ...m, note: show ? show(w, l) : `${w}–${l}`, noteWay: way(w, l) }] : [];
    }));
  const s = side.scores;
  const zero = () => 0;
  const times = (word: string) => (w: number, l: number) => (w + l > 1 ? `${word} ×${w + l}` : word);

  switch (what) {
    case "played": return made(`${side.played} played`, `Every match ${inYear}`, all);
    case "won": return made(`${side.w} won`, `Every win ${inYear}`, all.filter((m) => m.o === "W"));
    case "drawn": return made(`${side.d} drawn`, `Every draw ${inYear}`, all.filter((m) => m.o === "D"));
    case "lost": return made(`${side.l} lost`, `Every loss ${inYear}`, all.filter((m) => m.o === "L"));
    case "winRate": return made(`${side.winRate}% won`, `${side.w} of ${plural(side.played, "match", "matches")}`, all);
    case "unbeaten": return made(`${side.unbeatenRate}% unbeaten`, `${side.w + side.d} of ${plural(side.played, "match", "matches")} won or drawn`, all.filter((m) => m.o !== "L"));
    case "form": return made(`Last ${side.form.length}`, `The latest ${inYear}`, all.slice(-side.form.length));
    case "run": return made(`${side.bestRun} in a row`, `The best run of wins ${inYear}`, ids(side.bestRunIds));
    case "month": return side.busiestMonth
      ? made(MONTHS[side.busiestMonth.month], `The busiest month: ${plural(side.busiestMonth.played, "match", "matches")}`, all.filter((m) => monthOf(m.date) === side.busiestMonth!.month)) : null;
    case "sets": return s ? scored("Sets", `${s.setsWon} won, ${s.setsLost} lost`, (x) => x.setsWon, (x) => x.setsLost) : null;
    case "games": return s ? scored("Games", `${s.gamesWon} won, ${s.gamesLost} lost`, (x) => x.gamesWon, (x) => x.gamesLost) : null;
    case "bagelsWon": return s ? scored("6–0 sets won", `${s.bagelsWon} ${inYear}, and where they came`, (x) => x.bagelsWon, zero, times("6–0")) : null;
    case "bagelsLost": return s ? scored("6–0 sets lost", `${s.bagelsLost} ${inYear}, and where they came`, zero, (x) => x.bagelsLost, times("0–6")) : null;
    case "tiebreaks": return s ? scored("7–6 sets", `${s.tiebreaksWon} won, ${s.tiebreaksLost} lost`, (x) => x.tiebreaksWon, (x) => x.tiebreaksLost) : null;
    case "deciders": return s ? made("Went to a last set", `${s.decidersWon} won, ${s.decidersLost} lost`,
      all.flatMap((m) => (s.by[m.id]?.decider ? [{ ...m, note: s.by[m.id].decider === "W" ? "Won it" : "Lost it", noteWay: s.by[m.id].decider! }] : []))) : null;
    case "biggest": return s?.biggestWin ? made("Biggest win", "The most games between them", ids([s.biggestWin.matchId])) : null;
    case "closest": return s?.closest ? made("Closest match", s.closest.o === "D" ? "Nobody won it" : "The least between them", ids([s.closest.matchId])) : null;
    case "bestWin": return sport === "singles" && r.bestWin ? made("Best win", `The strongest player beaten ${inYear}`, ids([r.bestWin.matchId])) : null;
    case "firstWins": return sport === "singles" ? made("Beaten for the first time", "Played before, never beaten until these", ids(r.firstWinIds)) : null;
    case "rating": return sport === "singles" && r.rating != null
      ? made(`${r.rating} rating`, `${r.ratingChange != null ? `${signed(r.ratingChange)} ${inYear}. ` : ""}What each match ${r.ratingChange != null ? "" : inYear + " "}did to it`,
        all.map((m) => ({ ...m, note: signed(m.ratingChange || 0), noteWay: way(m.ratingChange || 0, 0) }))) : null;
    case "place": return sport === "singles" && r.place
      ? { title: "The club's table", sub: `As it stood ${inYear}. Only players with a settled rating have a place.`, table: r.place.table } : null;
    case "headToHead": {
      const groups = [{ label: "Ahead of", people: side.ahead }, { label: "Level with", people: side.level }, { label: "Behind", people: side.behind }]
        .filter((g) => g.people.length).map((g) => ({ ...g, label: `${g.label} ${g.people.length}` }));
      return groups.length ? { title: "Head to head", sub: `Wins against losses with each player ${inYear}`, groups } : null;
    }
    case "people": {
      const people = [...side.ahead, ...side.level, ...side.behind];
      return people.length ? { title: plural(people.length, "player") + " faced", sub: `${side.ahead.length} ahead of, ${side.level.length} level with, ${side.behind.length} behind`, people } : null;
    }
  }
}
