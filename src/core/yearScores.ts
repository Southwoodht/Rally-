import type { SetScore } from "./sets";

/**
 * What the scores inside a year's matches add up to (Sam, 2026-12-30: "games
 * scores like inside scores added as in 6-0 ones but added to the year").
 *
 * Every score handed in is already the right way round, `a` being the
 * player's games (orientToWinner for singles, the side of the net for
 * doubles). A match with no score, or one that contradicts its result, is
 * left out, and `scored` says how many were read so the screen can admit it.
 *
 * What counts as what, because the score box takes anything:
 *  - games: every game written down, except a match tie-break.
 *  - sets: finished sets only, 6-0 to 6-4, 7-5 and 7-6. "8-0", "12-2" and a
 *    3-1 that ran out of time are games, never sets, and 8-0 is not a 6-0.
 *  - a last "set" to 10 or more after real sets (10-8) is a match tie-break:
 *    a set won, but its points are not games.
 *  - "11-7, 9-11" is games to 11, another sport's scoring, and is skipped.
 */
export interface ScoredMatch { id: string; date: number; opponents: string[]; o: "W" | "D" | "L"; sets: SetScore[] | null }
export interface ScorePick { matchId: string; opponents: string[]; date: number; score: string; o: "W" | "D" | "L" }

/** One match's share of the totals below. */
export interface MatchScore {
  setsWon: number; setsLost: number; gamesWon: number; gamesLost: number;
  bagelsWon: number; bagelsLost: number; tiebreaksWon: number; tiebreaksLost: number;
  /** How the last set went, when it was one that settled the match. */
  decider: "W" | "L" | null;
}

export interface YearScores {
  /** Each scored match by id: what the totals are the sum of. */
  by: Record<string, MatchScore>;
  /** Matches with a score that could be used. */
  scored: number;
  setsWon: number; setsLost: number;
  gamesWon: number; gamesLost: number;
  /** 6-0 sets, and who they were with (a name each time). */
  bagelsWon: number; bagelsLost: number;
  bagelled: string[]; bagelledBy: string[];
  /** 7-6 sets. */
  tiebreaksWon: number; tiebreaksLost: number;
  /** Matches that got to one set all and were settled by a last set. */
  decidersWon: number; decidersLost: number;
  /** The win by the most games, and the closest match: a draw if there
   *  was one (its score is "" when nobody wrote one down). */
  biggestWin: ScorePick | null;
  closest: ScorePick | null;
}

const isSet = (s: SetScore): boolean => {
  const hi = Math.max(s.a, s.b), lo = Math.min(s.a, s.b);
  return (hi === 6 && lo <= 4) || (hi === 7 && (lo === 5 || lo === 6));
};

/** Fewer games than this is a knock-up: no "biggest" or "closest" from it. */
const MIN_GAMES = 6;

/** Rows in any order; a tie on biggest or closest goes to the newer one. */
export function yearScores(rows: ScoredMatch[]): YearScores | null {
  const t: YearScores = {
    by: {},
    scored: 0, setsWon: 0, setsLost: 0, gamesWon: 0, gamesLost: 0, bagelsWon: 0, bagelsLost: 0, bagelled: [], bagelledBy: [],
    tiebreaksWon: 0, tiebreaksLost: 0, decidersWon: 0, decidersLost: 0, biggestWin: null, closest: null,
  };
  let big = 0;
  // Closest, best first: a draw (nobody won it, whatever the games say),
  // then a match that went to a last set, then the fewest games between you.
  let best: number[] | null = null;
  const closer = (key: number[], pick: ScorePick) => {
    const i = best ? key.findIndex((k, j) => k !== best![j]) : 0;
    if (!best || i < 0 || key[i] < best[i]) { best = key; t.closest = pick; }
  };
  const pickOf = (m: ScoredMatch, score: string): ScorePick => ({ matchId: m.id, opponents: m.opponents, date: m.date, o: m.o, score });
  for (const m of [...rows].sort((a, b) => a.date - b.date)) {
    const sets = m.sets;
    if (!sets || !sets.length) { if (m.o === "D") closer([0, Infinity, 0, 0], pickOf(m, "")); continue; }
    if (sets.length > 1 && sets.every((s) => Math.max(s.a, s.b) >= 10)) continue;
    t.scored++;
    const final = sets[sets.length - 1];
    const matchTiebreak = sets.length > 1 && Math.max(final.a, final.b) >= 10 && sets.slice(0, -1).every(isSet);
    const was = { ...t };
    let mine = 0, theirs = 0, won = 0, lost = 0;
    for (const s of sets) {
      const tb = matchTiebreak && s === final;
      if (!tb) { mine += s.a; theirs += s.b; }
      if (!tb && !isSet(s)) continue;
      if (s.a > s.b) won++; else lost++;
      if (tb) continue;
      const hi = Math.max(s.a, s.b), lo = Math.min(s.a, s.b);
      if (hi === 6 && lo === 0) {
        if (s.a > s.b) { t.bagelsWon++; t.bagelled.push(...m.opponents); }
        else { t.bagelsLost++; t.bagelledBy.push(...m.opponents); }
      }
      if (hi === 7 && lo === 6) { if (s.a > s.b) t.tiebreaksWon++; else t.tiebreaksLost++; }
    }
    t.gamesWon += mine; t.gamesLost += theirs; t.setsWon += won; t.setsLost += lost;
    // 2-1 or 3-2 in sets, with every one of them finished.
    if (won + lost === sets.length && won + lost >= 3 && Math.abs(won - lost) === 1) { if (won > lost) t.decidersWon++; else t.decidersLost++; }
    t.by[m.id] = {
      setsWon: won, setsLost: lost, gamesWon: mine, gamesLost: theirs,
      bagelsWon: t.bagelsWon - was.bagelsWon, bagelsLost: t.bagelsLost - was.bagelsLost,
      tiebreaksWon: t.tiebreaksWon - was.tiebreaksWon, tiebreaksLost: t.tiebreaksLost - was.tiebreaksLost,
      decider: t.decidersWon > was.decidersWon ? "W" : t.decidersLost > was.decidersLost ? "L" : null,
    };
    const pick = pickOf(m, sets.map((s) => `${s.a}-${s.b}`).join(", "));
    const gap = mine - theirs, away = Math.abs(gap), games = mine + theirs;
    if (m.o === "D") { closer([0, away, 0, -games], pick); continue; }
    if (games < MIN_GAMES) continue;
    if (m.o === "W" && gap > 0 && gap >= big) { big = gap; t.biggestWin = pick; }
    // Same gap: the longer match was the closer one. More than two games
    // apart wasn't close, however many sets it took.
    if (away <= 2) closer([1, t.by[m.id].decider ? 0 : 1, away, -games], pick);
  }
  return t.scored ? t : null;
}

/** Won out of played as a whole percent, or null with nothing played. */
export const shareOf = (won: number, lost: number): number | null => (won + lost ? Math.round((won / (won + lost)) * 100) : null);
