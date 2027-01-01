// Tests for core/yearRecap.ts. Plain TypeScript with an assert; relative imports (see CLAUDE.md §1).
import { computeGlicko } from "./glicko";
import { againstEach, commonOpponents, headToHeadOf, ratePair, recordAmong, topPlayers, yearListing, type YearList } from "./yearLists";
import { recapWindow, recapYears, yearRecap } from "./yearRecap";

let failures = 0, checks = 0;
function ok(cond: boolean, what: string) { checks++; if (!cond) { failures++; console.error(`  FAIL ${what}`); } }
const T = (s: string) => new Date(s).getTime();

// When it shows.
ok(recapWindow(T("2026-12-24T23:59:00Z")) === null, "not on Christmas Eve");
const xmas = recapWindow(T("2026-12-25T00:00:00Z"));
ok(xmas?.year === 2026 && xmas.open, "Christmas Day: 2026, still open");
ok(recapWindow(T("2026-12-31T23:59:00Z"))?.open === true, "New Year's Eve: still open");
const jan = recapWindow(T("2027-01-01T00:01:00Z"));
ok(jan?.year === 2026 && !jan.open, "New Year's Day: still 2026, closed");
ok(recapWindow(T("2027-01-31T12:00:00Z"))?.year === 2026, "all of January");
ok(recapWindow(T("2027-02-01T00:00:00Z")) === null, "gone in February");

const players = ["sam", "zaach", "charlie", "hugh"].map((id) => ({ id, name: id }));
let n = 0;
const M = (p1: string, p2: string, winner: string, day: string, status = "confirmed") =>
  ({ id: "m" + n++, p1, p2, winner, date: T(day + "T12:00:00Z"), status });
const matches: any[] = [
  M("sam", "zaach", "p2", "2025-05-01"),
  M("sam", "charlie", "p1", "2025-06-01"),
  M("sam", "hugh", "p1", "2018-06-01", "legacy"),
  M("zaach", "sam", "p1", "2026-03-01"),
  M("sam", "zaach", "p1", "2026-09-01"),
  M("sam", "charlie", "p1", "2026-09-08"),
  M("charlie", "sam", "p2", "2026-09-15"),
  M("sam", "charlie", "draw", "2026-10-01"),
  M("hugh", "sam", "p2", "2026-11-01"),
  M("sam", "charlie", "p2", "2026-11-02", "short"),
  M("sam", "charlie", "p2", "2026-11-03", "disputed"),
];
const now = T("2026-12-26T12:00:00Z");
const r = yearRecap("sam", 2026, players, matches, [], now)!;
const s = r.singles!;
ok(s.w === 4 && s.d === 1 && s.l === 1 && s.played === 6, "2026 is 4-1-1; short and disputed count for nothing");
ok(s.winRate === 67 && s.unbeatenRate === 83, "won 67%, unbeaten 83%");
ok(s.bestRun === 3, "three in a row in September");
ok(s.busiestMonth?.month === 8 && s.busiestMonth.played === 3, "September busiest, 3 matches");
ok(s.form.join("") === "WWWDW", "last five, oldest first");
ok(s.ahead.map((x) => x.id).join() === "charlie,hugh" && s.level[0].id === "zaach" && !s.behind.length, "ahead of two, level with Zaach on the year alone");
ok(s.mostPlayed?.id === "charlie" && s.mostPlayed.w === 2 && s.mostPlayed.d === 1, "Charlie most played, 2-1-0");
ok(s.nemesis === null, "nobody leads him this year");
ok(r.firstWins.join() === "zaach", "first win over Zaach; Hugh was beaten in a legacy year, Charlie last year");
ok(r.before?.played === 2 && r.before.winRate === 50, "last year: 2 played, half won; legacy not in it");
ok(!!r.bestWin && matches.find((m) => m.id === r.bestWin!.matchId).date >= T("2026-01-01"), "best win is from this year");
ok(r.doubles === null, "no doubles, no doubles side");

// The point of the thing: a game between Christmas and New Year joins, and a
// January one doesn't, even when both are logged by the time it is read.
const later = [...matches, M("sam", "zaach", "p1", "2026-12-28"), M("sam", "zaach", "p2", "2027-01-02")];
const r2 = yearRecap("sam", 2026, players, later, [], T("2027-01-05T12:00:00Z"))!;
ok(r2.singles!.played === 7 && r2.singles!.w === 5, "28 December joins, 2 January doesn't");
const frozen = yearRecap("sam", 2026, players, later.slice(0, -1), [], T("2027-01-20T12:00:00Z"))!;
ok(r2.ratingChange === frozen.ratingChange && JSON.stringify(r2.place) === JSON.stringify(frozen.place), "January results never move last year's rating or place");

// Doubles sits beside singles, never in it.
const dbl: any[] = [
  { id: "d1", playedAt: T("2026-04-01T12:00:00Z"), teamA: ["sam", "hugh"], teamB: ["zaach", null], winner: "A" },
  { id: "d2", playedAt: T("2026-04-02T12:00:00Z"), teamA: ["zaach", "charlie"], teamB: ["hugh", "sam"], winner: "A" },
  { id: "d3", playedAt: T("2025-04-02T12:00:00Z"), teamA: ["zaach", "charlie"], teamB: ["hugh", "sam"], winner: "A" },
];
const r3 = yearRecap("sam", 2026, players, matches, dbl, now)!;
ok(r3.singles!.played === 6 && r3.doubles!.played === 2 && r3.doubles!.w === 1, "doubles counted apart");
ok(r3.doubles!.partner?.id === "hugh" && r3.doubles!.partner.w === 1, "partner most played with");
ok(yearRecap("hugh", 2025, players, matches, dbl, now)?.singles === null, "a doubles-only year still has a recap");
ok(yearRecap("hugh", 2024, players, matches, dbl, now) === null, "no games, no recap");

// A card for each year, and the scores inside them the right way round.
ok(recapYears("sam", matches, dbl, 2026).join() === "2026,2025", "2018 was only a legacy result, so no card");
ok(recapYears("sam", later, dbl, 2026)[0] === 2026, "a January game doesn't start next year's card early");
const scored = [
  { ...M("zaach", "sam", "p2", "2025-03-01"), score: "0-6, 6-4, 4-6" },
  { ...M("sam", "zaach", "p2", "2025-04-01"), score: "6-4" },     // old free text, winner's games first
  { ...M("sam", "zaach", "p1", "2025-05-01"), score: "6-6" },     // contradicts its result
];
const sc = yearRecap("sam", 2025, players, scored, [], now)!.singles!.scores!;
ok(sc.scored === 2 && sc.setsWon === 2 && sc.setsLost === 2 && sc.bagelsWon === 1 && sc.decidersWon === 1, "my games first, whichever side I was");
ok(sc.gamesWon === 20 && sc.gamesLost === 16, "games 20-16");
const dsc = yearRecap("hugh", 2026, players, [], [{ ...dbl[1], sets: [{ a: 6, b: 0 }, { a: 7, b: 6 }] }], now)!.doubles!.scores!;
ok(dsc.bagelsLost === 1 && dsc.tiebreaksLost === 1 && dsc.gamesWon === 6, "doubles read from team B's side");

// What opens when a number is tapped: exactly the matches it counted.
const nm = (id: string) => id;
const rows = (what: YearList, rr = r, sp: "singles" | "doubles" = "singles") => yearListing(rr, sp, what, nm)?.matches || [];
ok(rows("won").length === s.w && rows("won").every((m) => m.o === "W") && rows("won")[0].date > rows("won")[1].date, "won: all of them, newest first");
ok(rows("drawn").length === s.d && rows("lost").length === s.l && rows("played").length === s.played, "drawn, lost and played match their numbers");
ok(rows("unbeaten").length === s.w + s.d && rows("form").length === 5 && rows("month").length === 3, "unbeaten, last five, busiest month");
ok(rows("run").length === s.bestRun && rows("run").every((m) => m.o === "W"), "the best run lists its wins");
ok(rows({ with: "charlie" }).length === 3 && rows("firstWins").map((m) => m.opponents[0]).join() === "zaach", "one person's matches; the first-time win");
const hh = headToHeadOf(s), hhList = yearListing(r, "singles", "headToHead", nm)!.groups!;
ok(hh.ahead === 2 && hh.level === 1 && hh.behind === 0, "ahead, level and behind are the year card's own");
const of3 = (a: number, l: number, b: number) => { const n = (k: number) => Array.from({ length: k }, () => s.ahead[0]); return headToHeadOf({ ahead: n(a), level: n(l), behind: n(b) }).balance; };
ok(of3(2, 0, 0) > of3(4, 0, 2) && of3(4, 0, 2) === of3(2, 0, 1) && of3(0, 0, 2) < of3(0, 2, 0), "the better balance, whoever met more people");
ok(hhList.map((g) => g.label).join() === "Ahead of 2,Level with 1" && hhList.reduce((t, g) => t + g.people.length, 0) === hh.ahead + hh.level + hh.behind, "everybody counted is listed under their heading");
const zr = yearRecap("zaach", 2026, players, matches, [], now)!;
ok(rows({ with: "sam" }, zr).map((m) => m.id + m.o).join() === rows({ with: "zaach" }).map((m) => m.id + (m.o === "W" ? "L" : m.o === "L" ? "W" : "D")).join(), "two people's years list the same matches, the other way round");
// Like for like: the same people for both, never each other.
const both = commonOpponents(s, zr.singles!, ["sam", "zaach"]);
ok(both.length === 0 && recordAmong(zr.singles!, ["hugh"]) === null, "nobody in common, no record");
const cr = yearRecap("charlie", 2026, players, [...matches, M("charlie", "zaach", "p1", "2026-04-01")], [], now)!;
ok(commonOpponents(s, cr.singles!, ["sam", "charlie"]).join() === "zaach", "Zaach played both; Hugh only one; the two themselves left out");
const am = recordAmong(s, ["zaach", "charlie"])!;
const amList = yearListing(r, "singles", { among: ["zaach", "charlie"], title: "x" }, nm)!.people!;
ok(am.w === 3 && am.d === 1 && am.l === 1 && amList.reduce((t, p) => t + p.w + p.d + p.l, 0) === 5, "the people listed add up to the record");
// Sam's own example: volume must not decide it.
const many = (me: string, them: string, w: number, d: number, l: number) => [...Array(w).fill("p1"), ...Array(d).fill("draw"), ...Array(l).fill("p2")].map((o) => M(me, them, o, "2026-05-05"));
const ex = [...many("sam", "hugh", 4, 0, 0), ...many("charlie", "hugh", 1, 0, 0), ...many("sam", "zaach", 0, 0, 3), ...many("charlie", "zaach", 3, 2, 11), ...many("sam", "charlie", 2, 0, 0)];
const side = (id: string) => yearRecap(id, 2026, players, ex, [], now)!.singles!;
const each = againstEach(side("sam"), side("charlie"), ["sam", "charlie"]);
ok(each.map((x) => x.id + ":" + x.better).join() === "zaach:b,hugh:null", "4-0 and 1-0 are level; 3-2-11 beats 0-3; not each other");
ok(each[0].b.w === 3 && each[0].b.d === 2 && each[0].b.l === 11 && each[0].a.l === 3, "each record is against that person alone");
ok(ratePair(each[0].a, each[0].b).join() === "0%,19%", "the rate under Zaach's row");
ok(ratePair(each[1].a, each[1].b).join() === "100%,100%", "level reads the same");
ok(ratePair({ w: 1, d: 0, l: 1 }, { w: 56, d: 0, l: 57 }).join() === "50.0%,49.6%", "a winner never prints the same rate as the loser");
const dAm = recordAmong(r3.doubles!, r3.doubles!.matches[0].opponents)!;
ok(dAm.w + dAm.d + dAm.l <= 2, "a doubles match against two of them counts once");
ok(rows("bestWin")[0]?.id === r.bestWin!.matchId, "best win opens that match");
const r25 = yearRecap("sam", 2025, players, scored, [], now)!;
ok(rows("sets", r25).map((m) => m.note).join() === "0–1,2–1" && rows("games", r25).length === 2 && rows("bagelsWon", r25).length === 1, "set and game lists add up to the totals");
ok(rows("bagelsLost", r25).length === 0 && yearListing(r25, "singles", "bagelsLost", nm) === null, "nothing behind it, no list");
ok(rows("deciders", r25)[0]?.note === "Won it" && rows("played", r25)[2].score === "6-0, 4-6, 6-4", "last set; my games first in the row");
ok(rows({ partner: "hugh" }, r3, "doubles").length === 2 && rows("lost", r3, "doubles")[0].opponents.length === 2, "doubles: with a partner, against two");
const busy: any[] = [];
for (let i = 0; i < 24; i++) busy.push(M("sam", ["zaach", "charlie", "hugh"][i % 3], i % 4 ? "p1" : "p2", `2025-${String(1 + (i % 12)).padStart(2, "0")}-1${i % 9}`));
for (let i = 0; i < 9; i++) busy.push(M("sam", ["zaach", "charlie", "hugh"][i % 3], i % 3 ? "p1" : "draw", `2026-0${1 + i}-10`));
const rb = yearRecap("sam", 2026, players, busy, [], now)!;
ok(rb.ratingChange != null && rb.singles!.matches.reduce((t, m) => t + (m.ratingChange || 0), 0) === rb.ratingChange, "each match's rating change adds up to the year's");
ok(rb.rating === Math.round(computeGlicko(players, busy, now).rating.sam), "this year's rating is the very number the Table and profile print");
ok(topPlayers(rb, [rb.ranked[0]])[0] === rb.ranked[1] && topPlayers(rb, []).length <= 3, "top players skip the two being compared");
const club = yearListing(rb, "singles", "place", nm)?.table || [];
ok(club.length === rb.place!.of && club.find((x) => x.id === "sam")?.place === rb.place!.place, "the table behind the place holds the place");

console.log(`yearRecap: ${checks - failures}/${checks} passed`);
if (failures) process.exit(1);
