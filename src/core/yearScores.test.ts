// Tests for core/yearScores.ts. Plain TypeScript with an assert; relative imports (see CLAUDE.md §1).
import { parseSets } from "./sets";
import { shareOf, yearScores } from "./yearScores";

let failures = 0, checks = 0;
function ok(cond: boolean, what: string) { checks++; if (!cond) { failures++; console.error(`  FAIL ${what}`); } }
let n = 0;
const R = (o: "W" | "D" | "L", score: string, who = "zaach") => ({ id: "m" + ++n, date: n, opponents: [who], o, sets: parseSets(score) });

const y = yearScores([
  R("W", "6-0, 6-1", "charlie"),        // m1 biggest win, a 6-0
  R("L", "0-6, 6-4, 3-6", "zaach"),     // m2 decider lost, 6-0 against
  R("W", "7-6, 6-7, 10-8", "hugh"),     // m3 match tie-break: a set, not 18 games
  R("W", "8-0", "adrian"),              // m4 games only, and not a 6-0
  R("D", "6-6", "zaach"),               // m5 games only
  R("W", "11-7, 9-11, 11-4", "will"),   // m6 games to 11: skipped
  R("W", "", "will"),                   // m7 no score
  R("W", "6-3, 3-1", "charlie"),        // m8 one finished set
])!;
ok(y.scored === 6, "six usable scores of eight");
ok(y.setsWon === 6 && y.setsLost === 3, `sets 6-3, got ${y.setsWon}-${y.setsLost}`);
ok(y.gamesWon === 12 + 9 + 13 + 8 + 6 + 9 && y.gamesLost === 1 + 16 + 13 + 0 + 6 + 4, "games, without the match tie-break's points");
ok(y.bagelsWon === 1 && y.bagelled.join() === "charlie", "one 6-0; 8-0 isn't one");
ok(y.bagelsLost === 1 && y.bagelledBy.join() === "zaach", "one 6-0 against");
ok(y.tiebreaksWon === 1 && y.tiebreaksLost === 1, "7-6 sets, one each");
ok(y.decidersWon === 1 && y.decidersLost === 1, "last sets, one each");
ok(y.biggestWin?.matchId === "m1", "biggest win by games, 11 clear");
ok(y.closest?.matchId === "m5", "a draw is closer than any win or loss");
const closest = (...rows: any[]) => yearScores(rows)!.closest;
ok(closest(R("W", "7-6, 6-7, 10-8"), R("L", "4-6"))?.o === "W", "a last set is closer than a short loss");
ok(closest(R("L", "4-6"), R("W", "7-6"))?.score === "7-6", "then the fewest games");
ok(closest(R("D", ""), R("L", "4-6"))?.score === "", "a draw nobody scored still counts");
ok(closest(R("D", "6-3, 3-6"), R("D", "6-1, 4-6"), R("D", ""))?.score === "6-3, 3-6", "between draws, the level one, then one with a score");
ok(closest(R("W", "6-0, 6-7, 6-0"), R("W", "6-1, 6-1")) === null, "three sets but ten games apart is not close");
ok(yearScores([R("W", "")]) === null, "no scores, nothing to say");
ok(yearScores([R("W", "6-1, 6-1")])!.closest === null, "a thrashing is not a close match");
ok(shareOf(2, 1) === 67 && shareOf(0, 0) === null, "share");

console.log(`yearScores: ${checks - failures}/${checks} passed`);
if (failures) process.exit(1);
