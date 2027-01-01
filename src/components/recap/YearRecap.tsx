"use client";
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Share, Users } from "lucide-react";
import { ModeSwitch } from "@/components/doubles/ModeSwitch";
import { SubHeader } from "@/components/layout/SubHeader";
import { HeadToHeadSheet, ListSheet, type H2HGroup } from "@/components/profile/HeadToHeadRecord";
import type { OpponentRecord } from "@/components/profile/OpponentRecords";
import { Avatar } from "@/components/ui/Avatar";
import { GroupCard, GroupLabel } from "@/components/ui/Grouped";
import { FormDots, SurfaceCard } from "@/components/ui/Surfaces";
import { levelNow } from "@/core/levels";
import type { H2HRecord } from "@/core/rivals";
import { againstEach, headToHeadOf, ratePair, recordAmong, topPlayers, yearListing, type YearList } from "@/core/yearLists";
import type { YearRecap as Recap, YearSide } from "@/core/yearRecap";
import { shareOf, type ScorePick, type YearScores } from "@/core/yearScores";
import { YearListSheet } from "@/components/recap/YearListSheet";
import { distinctFirstName, formatMatchDate, fullNameOf, isFormerPlayer, ordinal } from "@/lib/format";
import { shareProfileCard } from "@/lib/shareCard";
import {
  FEED_CARD, FEED_HERO, FEED_LIME, FEED_LIME_INK, FEED_ON_HERO, FEED_LOST, FEED_RAISED, FEED_TEXT_HI, FEED_TEXT_MID, FORM_WIN, LINE, body, display, input, tabular, tight,
} from "@/lib/theme";

// Your year on one card (Sam, 2026-12-30). core/yearRecap.ts does all the
// counting; this only words it. The screen and the picture it shares are
// drawn from the same facts, so they cannot disagree.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const rec = (r: { w: number; d: number; l: number }) => `${r.w}–${r.d}–${r.l}`;
const count = (r: H2HRecord) => r.w + r.d + r.l;
const matchesWord = (n: number) => n + (n === 1 ? " match" : " matches");

/** Score rows before "Show all": sets, games and the 6–0s. */
const SCORES_SHOWN = 3;

interface Fact { label: string; value: string; sub?: string; /** The list behind it. */ show?: YearList }

/** "Charlie Henry ×2, Freddie C": who, and how often when it's more than once. */
function namesWithCounts(ids: string[], nameOf: (id: string) => string): string {
  const by = new Map<string, number>();
  ids.forEach((id) => by.set(id, (by.get(id) || 0) + 1));
  const all = Array.from(by).sort((a, b) => b[1] - a[1]);
  const shown = all.slice(0, 3).map(([id, n]) => nameOf(id) + (n > 1 ? ` ×${n}` : ""));
  return shown.join(", ") + (all.length > 3 ? ` and ${all.length - 3} more` : "");
}

/** The scores added up. `short` is the shared picture: no names, no dates. */
function scoreFacts(s: YearScores | null, nameOf: (id: string) => string, short = false): Fact[] {
  if (!s) return [];
  const out: Fact[] = [];
  const v = (w: number, l: number) => `${w} won, ${l} lost`;
  const pct = (w: number, l: number) => `${shareOf(w, l)}% won`;
  if (s.setsWon + s.setsLost) out.push({ label: "Sets", show: "sets", value: v(s.setsWon, s.setsLost), sub: pct(s.setsWon, s.setsLost) });
  if (s.gamesWon + s.gamesLost) out.push({ label: "Games", show: "games", value: v(s.gamesWon, s.gamesLost), sub: pct(s.gamesWon, s.gamesLost) });
  if (short) {
    if (s.bagelsWon) out.push({ label: "6–0 sets won", value: String(s.bagelsWon) });
    return out;
  }
  if (s.bagelsWon) out.push({ label: "6–0 sets won", show: "bagelsWon", value: String(s.bagelsWon), sub: "v " + namesWithCounts(s.bagelled, nameOf) });
  if (s.bagelsLost) out.push({ label: "6–0 sets lost", show: "bagelsLost", value: String(s.bagelsLost), sub: "v " + namesWithCounts(s.bagelledBy, nameOf) });
  if (s.tiebreaksWon + s.tiebreaksLost) out.push({ label: "7–6 sets", show: "tiebreaks", value: v(s.tiebreaksWon, s.tiebreaksLost) });
  if (s.decidersWon + s.decidersLost) out.push({ label: "Went to a last set", show: "deciders", value: v(s.decidersWon, s.decidersLost) });
  const pick = (label: string, show: YearList, p: ScorePick | null) => {
    if (!p) return;
    const word = p.o === "W" ? "Won" : p.o === "L" ? "Lost" : "Drew";
    out.push({ label, show, value: p.score.replace(/-/g, "–") || "A draw", sub: `${p.score ? word + " " : ""}v ${p.opponents.map(nameOf).join(" and ") || "someone"} · ${formatMatchDate(p.date).replace(/ /g, "\u00a0")}` });
  };
  pick("Biggest win", "biggest", s.biggestWin);
  if (s.closest && s.closest.matchId !== s.biggestWin?.matchId) pick("Closest match", "closest", s.closest);
  return out;
}

/** Shared opponents shown before "Show all". */
const EACH_SHOWN = 6;

interface VsRow { group: "Same opponents" | "Matches" | "Scores" | "In the club"; label: string; /** When two labels could match. */ key?: string; /** One under another, where one line is too long for the column. */ lines?: [string[], string[]]; /** Win rates, under each record. */ rates?: [string, string]; /** The right-hand list, when it is a different one. */ showB?: YearList; /** What a tap on either number lists. */ show: YearList; a: string; b: string; /** which side did better, when better means something */ better: "a" | "b" | null }

/** One year beside another. A dash is a number that year doesn't have, and
 *  is never beaten by one that does. */
function versus(a: Recap, b: Recap, sport: "singles" | "doubles", currentYear: number, two: string[], oppName: (id: string) => string): VsRow[] {
  const A = sport === "singles" ? a.singles : a.doubles, B = sport === "singles" ? b.singles : b.doubles;
  if (!A || !B) return [];
  const rows: VsRow[] = [];
  let group: VsRow["group"] = "Matches";
  for (const x of againstEach(A, B, two)) rows.push({ group: "Same opponents", key: x.id, label: oppName(x.id), show: { with: x.id }, a: rec(x.a), b: rec(x.b), rates: ratePair(x.a, x.b), better: x.better });
  const add = (label: string, list: YearList, x: number | null, y: number | null, show: (n: number) => string = String, judge: "high" | "low" | null = "high") => {
    if (x == null && y == null) return;
    const better = x == null || y == null || x === y || !judge ? null : (x > y) === (judge === "high") ? "a" : "b";
    rows.push({ group, label, show: list, a: x == null ? "–" : show(x), b: y == null ? "–" : show(y), better });
  };
  const pc = (n: number) => n + "%";
  const s = (side: YearSide, w: "sets" | "games") => side.scores ? shareOf(side.scores[w === "sets" ? "setsWon" : "gamesWon"], side.scores[w === "sets" ? "setsLost" : "gamesLost"]) : null;
  add("Played", "played", A.played, B.played, String, null);
  rows.push({ group, label: "Record", show: "played", a: rec(A), b: rec(B), better: null });
  add("Matches won", "winRate", A.winRate, B.winRate, pc);
  add("Unbeaten", "unbeaten", A.unbeatenRate, B.unbeatenRate, pc);
  add("Best run", "run", A.bestRun, B.bestRun);
  // People, not matches: the year card's ahead / level / behind. Green is the
  // better balance of the two ends.
  const hA = headToHeadOf(A), hB = headToHeadOf(B);
  const three = (h: typeof hA) => [`${h.ahead} ahead`, `${h.level} level`, `${h.behind} behind`];
  rows.push({ group, label: "Head to head", show: "headToHead", a: three(hA).join(", "), b: three(hB).join(", "), lines: [three(hA), three(hB)], better: hA.balance > hB.balance ? "a" : hA.balance < hB.balance ? "b" : null });
  // A total, so it is never green: who they met, and how often, decides it.
  const topA = topPlayers(a, two), topB = topPlayers(b, two);
  const x = recordAmong(A, topA), y = recordAmong(B, topB);
  if (sport === "singles" && (x || y)) {
    const word = topA.length === 3 && topB.length === 3 ? "top 3" : "top players", title = "Against the " + word;
    rows.push({ group, label: "Record v " + word, show: { among: topA, title }, showB: { among: topB, title }, a: x ? rec(x) : "–", b: y ? rec(y) : "–", better: null });
  }
  group = "Scores";
  add("Sets won", "sets", s(A, "sets"), s(B, "sets"), pc);
  add("Games won", "games", s(A, "games"), s(B, "games"), pc);
  if (A.scores?.bagelsWon || B.scores?.bagelsWon) add("6–0 sets won", "bagelsWon", A.scores?.bagelsWon ?? null, B.scores?.bagelsWon ?? null);
  group = "In the club";
  if (sport === "singles") {
    // "1st" alone oversells a small table, and 1st of 4 isn't better than 4th
    // of 20: a winner only when both years ranked the same number of people.
    const place = (r: Recap) => (r.place ? `${ordinal(r.place.place)} of ${r.place.of}` : "–");
    if (a.place || b.place) rows.push({
      group, label: "Place", show: "place", a: place(a), b: place(b),
      better: a.place && b.place && a.place.of === b.place.of && a.place.place !== b.place.place ? (a.place.place < b.place.place ? "a" : "b") : null,
    });
    const now = [a.year, b.year].includes(currentYear);
    add(now ? "Rating" : "Rating at year end", "rating", a.rating, b.rating);
    if (now && (a.rating != null || b.rating != null)) {
      const row = rows[rows.length - 1], word = (r: Recap, v: string) => (r.rating == null ? v : v + (r.year === currentYear ? " now" : " at end"));
      row.a = word(a, row.a); row.b = word(b, row.b);
    }
  }
  return rows;
}

function factsFor(r: Recap, sport: "singles" | "doubles", nameOf: (id: string) => string): Fact[] {
  const side = sport === "singles" ? r.singles : r.doubles;
  if (!side) return [];
  const out: Fact[] = [];
  if (sport === "singles") {
    if (r.bestWin) out.push({ label: "Best win", show: "bestWin", value: nameOf(r.bestWin.opponentId), sub: formatMatchDate(r.bestWin.date) });
    if (r.firstWins.length) {
      const names = r.firstWins.slice(0, 2).map(nameOf);
      const more = r.firstWins.length - names.length;
      out.push({ label: "Beaten for the first time", show: "firstWins", value: more ? names.join(", ") + ` and ${more} more` : names.join(" and ") });
    }
  } else if (r.doubles?.partner) {
    out.push({ label: "Partner of the year", show: { partner: r.doubles.partner.id }, value: nameOf(r.doubles.partner.id), sub: `${matchesWord(count(r.doubles.partner))} together · ${rec(r.doubles.partner)}` });
  }
  if (side.mostPlayed) out.push({ label: sport === "doubles" ? "Most faced" : "Most played", show: { with: side.mostPlayed.id }, value: nameOf(side.mostPlayed.id), sub: `${matchesWord(count(side.mostPlayed))} · ${rec(side.mostPlayed)}` });
  if (side.nemesis) out.push({ label: "Nemesis", show: { with: side.nemesis.id }, value: nameOf(side.nemesis.id), sub: rec(side.nemesis) });
  if (side.bestRun >= 2) out.push({ label: "Best run", show: "run", value: side.bestRun + " wins in a row" });
  if (side.busiestMonth && side.busiestMonth.played >= 2) out.push({ label: "Busiest month", show: "month", value: MONTHS[side.busiestMonth.month], sub: matchesWord(side.busiestMonth.played) });
  return out;
}

/** The other sport in a line, for the picture; the screen has the switch. */
const doublesFact = (r: Recap, sport: "singles" | "doubles"): Fact[] =>
  sport === "singles" && r.doubles ? [{ label: "Doubles", value: matchesWord(r.doubles.played), sub: rec(r.doubles) }] : [];

/** Last year in a line, for the picture; the screen has a whole table. */
const beforeFact = (r: Recap, sport: "singles" | "doubles"): Fact[] =>
  sport === "singles" && r.before && r.singles
    ? [{ label: `Next to ${r.year - 1}`, value: `${matchesWord(r.singles.played)}, was ${r.before.played}`, sub: `Won ${r.singles.winRate}%, was ${r.before.winRate}%` }] : [];

const signed = (n: number) => (n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0");

/** A number as a button, where there is a list behind it. */
function Tap({ onTap, label, style, children }: { onTap?: () => void; label: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return onTap
    ? <button type="button" aria-label={label} onClick={onTap} style={{ background: "none", border: "none", padding: 0, margin: 0, font: "inherit", color: "inherit", textAlign: "inherit", cursor: "pointer", ...style }}>{children}</button>
    : <div style={style}>{children}</div>;
}

/** The card on Home while the recap is on show. */
export function YearRecapCard({ recap, open, onOpen }: { recap: Recap; open: boolean; onOpen: () => void }) {
  const side = recap.singles || recap.doubles;
  if (!side) return null;
  return (
    <button
      type="button" onClick={onOpen}
      style={{ display: "block", width: "100%", background: "none", border: "none", padding: 0, marginBottom: 12, textAlign: "left", cursor: "pointer", color: "inherit" }}
    >
      <SurfaceCard radius={20} pad="16px">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ ...tabular, ...tight(40), fontFamily: display, fontWeight: 700, fontSize: 40, lineHeight: 1, color: FEED_LIME }}>{recap.year}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: body, fontWeight: 700, fontSize: 16, color: FEED_TEXT_HI }}>Your year on court</div>
            <div style={{ ...tabular, fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 3 }}>
              {matchesWord(side.played)}{recap.singles ? "" : " of doubles"} · {side.winRate}% won
            </div>
            {open && <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 1 }}>Still counting until New Year</div>}
          </div>
          <ChevronRight size={20} strokeWidth={2} color={FEED_TEXT_MID} style={{ flexShrink: 0 }} />
        </div>
      </SurfaceCard>
    </button>
  );
}

/** A row of years to pick from; scrolls sideways when a career is long. */
function YearPills({ years, on, onPick, label }: { years: number[]; on: number | null; onPick: (y: number) => void; label: string }) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", gap: 8, overflowX: "auto", margin: "0 -16px 14px", padding: "0 16px", scrollbarWidth: "none" }}>
      {years.map((y) => (
        <button key={y} type="button" aria-pressed={y === on} onClick={() => onPick(y)}
          style={{ ...tabular, flexShrink: 0, height: 36, padding: "0 16px", borderRadius: 18, border: "1.5px solid " + (y === on ? FEED_TEXT_HI : "transparent"), cursor: "pointer", background: y === on ? FEED_HERO : FEED_CARD, color: y === on ? FEED_ON_HERO : FEED_TEXT_MID, fontFamily: body, fontWeight: 600, fontSize: 15 }}>
          {y}
        </button>
      ))}
    </div>
  );
}

/** One side of the comparison: who, and which of their years. The year is the
 *  phone's own picker, so there is only ever one row of years on the card. */
function Face({ player, name, year, years, onYear, onChange }: { player: any; name: string; year: number; years: number[]; onYear: (y: number) => void; onChange?: () => void }) {
  const who = (
    <>
      <span style={{ display: "flex", justifyContent: "center" }}><Avatar player={player} size={56} /></span>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3, fontFamily: body, fontWeight: 700, fontSize: 16, color: FEED_TEXT_HI, marginTop: 8 }}>{name}{onChange && <ChevronDown size={16} strokeWidth={2} color={FEED_TEXT_MID} style={{ flexShrink: 0 }} />}</span>
    </>
  );
  const pill: React.CSSProperties = { ...tabular, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, height: 34, padding: "0 12px", borderRadius: 17, background: FEED_RAISED, color: FEED_TEXT_HI, fontFamily: body, fontWeight: 600, fontSize: 15 };
  return (
    <div style={{ textAlign: "center", minWidth: 0 }}>
      {onChange ? <Tap onTap={onChange} label={`Compare with somebody else, not ${name}`} style={{ width: "100%", textAlign: "center" }}>{who}</Tap> : who}
      <span style={{ position: "relative", display: "inline-block", marginTop: 8 }}>
        <span aria-hidden={years.length > 1} style={pill}>{year}{years.length > 1 && <ChevronDown size={15} strokeWidth={2} color={FEED_TEXT_MID} />}</span>
        {years.length > 1 && (
          <select value={year} onChange={(e) => onYear(Number(e.target.value))} aria-label={`Which year for ${name}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, fontSize: 16, cursor: "pointer" }}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
      </span>
    </div>
  );
}

/** Whose years to put beside these. Only people with a card in this sport;
 *  the ones played most that year first. */
function ComparePicker({ players, me, self, sport, yearsOf, ownYears, faced, on, onPick, onClose }: {
  players: any[]; me: any; self: boolean; sport: "singles" | "doubles"; yearsOf: (who: string, sport: "singles" | "doubles") => number[];
  /** They have another year of their own to go back to. */
  ownYears: boolean; faced: H2HRecord[]; on: string | null; onPick: (id: string | null) => void; onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const all = useMemo(() => {
    const met: Record<string, number> = {};
    faced.forEach((r) => { met[r.id] = count(r); });
    return players.filter((p: any) => p.id !== me?.id && !p.inactive && !isFormerPlayer(p))
      .map((p: any) => ({ p, years: yearsOf(p.id, sport), met: met[p.id] || 0 })).filter((x) => x.years.length)
      .sort((a, b) => b.met - a.met || fullNameOf(a.p).localeCompare(fullNameOf(b.p)));
  }, [players, me, sport, yearsOf, faced]);
  const term = q.trim().toLowerCase();
  const shown = term ? all.filter((x) => fullNameOf(x.p).toLowerCase().includes(term)) : all;
  const row = (key: string, p: any, title: string, sub: string, first: boolean, active: boolean, pick: () => void) => (
    <button key={key} type="button" aria-pressed={active} onClick={pick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", boxSizing: "border-box", padding: "11px 16px", border: "none", borderTop: first ? "none" : "1px solid " + LINE, background: "none", textAlign: "left", color: "inherit", cursor: "pointer" }}>
      <Avatar player={p} size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontFamily: body, fontWeight: 600, fontSize: 15, color: FEED_TEXT_HI }}>{title}</span>
        <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 1 }}>{sub}</span>
      </span>
      {active && <Check size={18} strokeWidth={2.5} color={FEED_TEXT_HI} style={{ flexShrink: 0 }} />}
    </button>
  );
  const own = ownYears && !term;
  return (
    <ListSheet title="Compare with" sub={`Anyone with a year of ${sport} here`} onClose={onClose}>
      {all.length > 8 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search players" style={{ ...input, fontSize: 16, marginBottom: 12 }} />}
      <GroupCard>
        {own && row("own", me, self ? "Your other years" : "Their other years", "One year next to another", true, !on, () => onPick(null))}
        {shown.map((x, i) => row(x.p.id, x.p, fullNameOf(x.p), x.years.slice(0, 4).join(", ") + (x.years.length > 4 ? ` and ${x.years.length - 4} more` : ""), !i && !own, on === x.p.id, () => onPick(x.p.id)))}
        {!shown.length && <div style={{ padding: "14px 16px", fontFamily: body, fontWeight: 500, fontSize: 14, color: FEED_TEXT_MID }}>{term ? "Nobody by that name." : `Nobody else has played ${sport} yet.`}</div>}
      </GroupCard>
    </ListSheet>
  );
}

export function YearRecap({ startYear, currentYear, startSport = "singles", years, sportYears, load: count, yearsOf, me, self, players, clubName, onBack }: {
  /** The year it opens on, and every year with a card, newest first. */
  startYear: number; years: number[];
  /** Today's year: games are still joining that one. */
  currentYear: number;
  startSport?: "singles" | "doubles";
  /** The years with any singles, and with any doubles: what there is to compare. */
  sportYears: { singles: number[]; doubles: number[] };
  /** Counts one year; only the years on screen are ever counted. */
  load: (year: number, who?: string) => Recap | null;
  /** Anybody's years with a game in this sport, newest first. */
  yearsOf: (who: string, sport: "singles" | "doubles") => number[];
  /** Whose years, and whether that is you. */
  me: any; self: boolean; players: any[]; clubName: string; onBack: () => void;
}) {
  const [year, setYear] = useState(startYear);
  const [against, setAgainst] = useState<number | null>(null);
  const [wanted, setSport] = useState<"singles" | "doubles">(startSport);
  // Each year is counted once, until the matches change.
  const load = useMemo(() => {
    const seen = new Map<string, Recap | null>();
    return (y: number, who?: string) => { const k = y + ":" + (who || ""); if (!seen.has(k)) seen.set(k, count(y, who)); return seen.get(k) || null; };
  }, [count]);
  const recap = useMemo(() => load(year), [load, year]);
  // Whatever they picked, when this year has it; the other one when not.
  const sport: "singles" | "doubles" = recap?.[wanted] ? wanted : recap?.singles ? "singles" : "doubles";
  /** Somebody else's years beside these (Sam, 2027-01-01); null is their own. */
  const [picked, setRival] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  /** The comparison has the screen to itself; Back returns to the card. */
  const [comparing, setComparing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { top.current?.parentElement?.scrollTo(0, 0); }, [comparing]);
  const rivalYears = useMemo(() => (picked ? yearsOf(picked, sport) : []), [picked, yearsOf, sport]);
  // Somebody with no doubles drops out on the doubles side, and comes back.
  const rivalId = rivalYears.length ? picked : null;
  const others = rivalId ? rivalYears : sportYears[sport].filter((y) => y !== year);
  // The same year for somebody else, the year before for themselves, unless
  // they choose another.
  const vs = against != null && others.includes(against) ? against
    : rivalId && others.includes(year) ? year : others.find((y) => y < year) ?? others[others.length - 1] ?? null;
  const other = useMemo(() => (vs == null ? null : load(vs, rivalId || undefined)), [load, vs, rivalId]);
  const [sheet, setSheet] = useState<H2HGroup | null>(null);
  /** The list open over the card, and whether it is from the year beside it. */
  const [listed, setListed] = useState<{ what: YearList; beside?: boolean } | null>(null);
  const [allEach, setAllEach] = useState(false);
  const [allScores, setAllScores] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const byId = useMemo(() => Object.fromEntries((players || []).map((p: any) => [p.id, p])), [players]);
  const side = recap && recap[sport];
  if (!recap || !side) return null;
  const open = year === currentYear;
  // "Charlie's 2026" on somebody else's.
  const whose = self ? "Your" : me?.name ? String(me.name).trim() + "’s" : "Their";

  const nameOf = (id: string) => fullNameOf(byId[id]);
  const people = (list: H2HRecord[]): OpponentRecord[] =>
    list.map((r) => ({ player: byId[r.id], w: r.w, d: r.d, l: r.l, levelLabel: levelNow(byId[r.id])?.cat || undefined }));
  const lead = people(side.ahead), level = people(side.level), behind = people(side.behind);
  const rival = rivalId ? byId[rivalId] : null;
  const listFor = (what: YearList, beside = false) => { const r = beside ? other : recap; return r ? yearListing(r, sport, what, nameOf) : null; };
  const opened = listed && listFor(listed.what, listed.beside);
  // Whose it is, when it isn't from the card on screen.
  const list = opened && listed?.beside && rival ? { ...opened, sub: [fullNameOf(rival), opened.sub].filter(Boolean).join(" · ") } : opened;
  /** What a tap on a number does; nothing when there is no list behind it. */
  const tap = (what: YearList, beside = false) => (listFor(what, beside) ? () => setListed({ what, beside }) : undefined);
  const facts = factsFor(recap, sport, nameOf);
  const scores = scoreFacts(side.scores, nameOf);
  /** The two being compared, who are never their own opposition. */
  const two = [me?.id, rivalId || me?.id];
  const vsRows = other ? versus(recap, other, sport, currentYear, two, (id) => distinctFirstName(byId[id], players)) : [];
  const canPick = (players || []).some((p: any) => p.id !== me?.id && !p.inactive && !isFormerPlayer(p));
  const meName = self ? "You" : distinctFirstName(me, players);
  /** What the two did to each other, when it is the same year for both. */
  const met = rivalId && vs === year ? { ...({ w: 0, d: 0, l: 0 }), ...[...side.ahead, ...side.level, ...side.behind].find((r) => r.id === rivalId) } : null;
  const rankings = sport === "singles" ? [
    ...(recap.place ? [{ label: clubName, value: ordinal(recap.place.place) + " of " + recap.place.of }] : []),
    ...(recap.rating != null ? [{ label: open ? "rating now" : "rating, end of " + year, value: String(recap.rating) }] : []),
  ] : [];
  // The scores speak for the matches that had one; say how many that was.
  const partScored = side.scores && side.scores.scored < side.played ? `${side.scores.scored} of ${side.played}` : null;

  const openPerson = (id: string) => setListed({ what: { with: id } });

  const share = async () => {
    if (busy) return;
    setBusy(true); setNote("");
    try {
      const h2h = (l: OpponentRecord[]) => l.map((o) => ({ name: fullNameOf(o.player), w: o.w, d: o.d, l: o.l }));
      const r = await shareProfileCard({
        name: fullNameOf(me), photo: me?.avatarUrl || null, club: clubName,
        year: { year: recap.year, sport, mine: self, scored: partScored, facts: [...scoreFacts(side.scores, nameOf, true), ...facts, ...doublesFact(recap, sport), ...beforeFact(recap, sport)] },
        record: side, winRate: side.winRate, unbeatenRate: side.unbeatenRate,
        // A drop is on the screen but not on the picture they show off.
        rankings: rankings.map((x) => (x.label === clubName || !(recap.ratingChange! > 0) ? x : { ...x, value: `${x.value} (${signed(recap.ratingChange!)})` })), form: side.form, beats: h2h(lead), losesTo: h2h(behind),
        trophies: [], achievements: { done: [], total: 0 },
      });
      if (r === "saved") setNote("Saved as a picture. Find it in your downloads to share.");
    } catch (e: any) {
      setNote(e?.message || "Couldn't make the card.");
    }
    setBusy(false);
  };

  // The same quiet underline as ahead / level / behind on the profile.
  const under = (what: YearList): React.CSSProperties => (tap(what) ? { display: "inline-block", borderBottom: "1px solid " + LINE, paddingBottom: 1 } : {});
  const big = (n: number, label: string, colour: string, what: YearList) => (
    <Tap onTap={tap(what)} label={`Show the ${n} ${label}`} style={{ textAlign: "center" }}>
      <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 50, lineHeight: 1, color: colour }}>{n}</div>
      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 6 }}><span style={under(what)}>{label}</span></div>
    </Tap>
  );
  const small = (value: string, label: string, what: YearList, under2?: string) => (
    <Tap key={label} onTap={tap(what)} label={`Show what is behind ${value} ${label}`} style={{ textAlign: "center", minWidth: 0 }}>
      <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 20, color: FEED_TEXT_HI, whiteSpace: "nowrap" }}>{value}</div>
      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><span style={under(what)}>{label}</span></div>
      {under2 && <div style={{ ...tabular, fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 3 }}>{under2}</div>}
    </Tap>
  );
  const person = (n: number, group: H2HGroup, colour: string) => (
    <button type="button" key={group} disabled={!n} onClick={() => setSheet(group)} aria-label={n ? `Show the ${n} ${group}` : undefined}
      style={{ background: "none", border: "none", padding: 0, textAlign: "center", cursor: n ? "pointer" : "default", color: "inherit" }}>
      <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 28, lineHeight: 1, color: colour }}>{n}</div>
      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 5 }}><span style={n ? { display: "inline-block", borderBottom: "1px solid " + LINE, paddingBottom: 1 } : undefined}>{group}</span></div>
    </button>
  );
  const rule: React.CSSProperties = { borderTop: "1px solid " + LINE, marginTop: 16, paddingTop: 16 };
  const tiles = [small(String(side.played), "played", "played"), small(side.winRate + "%", "won", "winRate"), small(side.unbeatenRate + "%", "unbeaten", "unbeaten")];

  const factCard = (title: string, list: Fact[], more?: () => void) => (
    <div style={{ marginTop: 22 }}>
      <GroupLabel>{title}</GroupLabel>
      <GroupCard>
        {list.map((f, i) => (
          <button key={f.label} type="button" disabled={!f.show}
            onClick={() => { if (f.show) setListed({ what: f.show }); }}
            style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", boxSizing: "border-box", padding: "12px 12px 12px 16px", background: "none", border: "none", borderTop: i ? "1px solid " + LINE : "none", textAlign: "left", color: "inherit", cursor: "pointer" }}>
            <span style={{ flexShrink: 0, maxWidth: "42%", fontFamily: body, fontWeight: 500, fontSize: 14, color: FEED_TEXT_MID }}>{f.label}</span>
            <span style={{ flex: 1, minWidth: 0, textAlign: "right" }}>
              <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 600, fontSize: 15, color: FEED_TEXT_HI }}>{f.value}</span>
              {f.sub && <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 1 }}>{f.sub}</span>}
            </span>
            <ChevronRight size={16} strokeWidth={2} color={FEED_TEXT_MID} style={{ flexShrink: 0 }} />
          </button>
        ))}
        {more && <button type="button" onClick={more} style={{ width: "100%", padding: "13px 16px", background: "none", border: "none", borderTop: "1px solid " + LINE, fontFamily: body, fontWeight: 600, fontSize: 14, color: FEED_TEXT_HI, cursor: "pointer" }}>Show all scores</button>}
      </GroupCard>
    </div>
  );

  const sheets = (
    <>
      {list && <YearListSheet list={list} byId={byId} meId={listed!.beside && rivalId ? rivalId : me?.id} onShow={(what) => setListed({ what, beside: listed!.beside })} onClose={() => setListed(null)} />}
      {choosing && (
        <ComparePicker players={players} me={me} self={self} sport={sport} yearsOf={yearsOf} ownYears={sportYears[sport].length > 1} faced={[...side.ahead, ...side.level, ...side.behind]} on={rivalId}
          onPick={(id) => { setRival(id); setAgainst(null); setChoosing(false); setComparing(true);
          }} onClose={() => setChoosing(false)} />
      )}
    </>
  );
  const wrap: React.CSSProperties = { maxWidth: 620, margin: "0 auto", padding: "calc(env(safe-area-inset-top) + 16px) 16px 48px", boxSizing: "border-box" };

  if (comparing && vs != null && vsRows.length) {
    const theirName = rival ? distinctFirstName(rival, players) : meName;
    const number = (row: VsRow, k: "a" | "b") => (
      <Tap onTap={tap(k === "b" && row.showB ? row.showB : row.show, k === "b")} label={`${row.label}, ${k === "a" ? meName : theirName} ${k === "a" ? year : vs}: ${row[k]}${row.rates ? ", " + row.rates[k === "a" ? 0 : 1] + " won" : ""}`}
        style={{ padding: row.rates ? "10px 0" : "13px 0", textAlign: "center", whiteSpace: "nowrap", ...tabular, fontFamily: body, fontSize: 16, fontWeight: row.better === k ? 700 : 500, color: row.better === k ? FORM_WIN : FEED_TEXT_HI }}>
        {row.lines
          ? <span style={{ display: "inline-block", fontSize: 15, lineHeight: 1.45, ...(row.better === k ? { background: "var(--form-chip, transparent)", borderRadius: 8, padding: "2px 7px" } : {}) }}>{row.lines[k === "a" ? 0 : 1].map((l) => <span key={l} style={{ display: "block" }}>{l}</span>)}</span>
          : row.better === k ? <span style={{ background: "var(--form-chip, transparent)", borderRadius: 8, padding: "2px 7px" }}>{row[k]}</span> : row[k]}
        {row.rates && <span style={{ display: "block", fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 3 }}>{row.rates[k === "a" ? 0 : 1]}</span>}
      </Tap>
    );
    // Who did better against more of the people both of them played.
    const each = vsRows.filter((x) => x.group === "Same opponents");
    const greens = (k: "a" | "b") => each.filter((x) => x.better === k).length;
    const level = each.length - greens("a") - greens("b");
    const sides = rival ? [meName, theirName] : [String(year), String(vs)];
    /** One half of the verdict: the leader's side of the score first, then
     *  who that is and how many went to neither. */
    const half = (title: string, a: number, b: number, neither: string, none: string) => {
      const won = a === b ? null : a > b ? 0 : 1, played = a + b > 0 || !!neither;
      const who = won == null ? "Even" : !rival ? sides[won] + " was better" : sides[won] === "You" ? "You lead" : sides[won] + " leads";
      return (
        <div style={{ textAlign: "center", fontFamily: body, color: FEED_TEXT_MID, padding: "0 4px" }}>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>{title}</div>
          <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 34, lineHeight: 1, color: FEED_TEXT_HI }}>{played ? `${Math.max(a, b)}–${Math.min(a, b)}` : "–"}</div>
          <div style={{ fontWeight: 700, fontSize: 14, color: won == null ? FEED_TEXT_MID : FEED_TEXT_HI, marginTop: 7 }}>{played ? who : none}</div>
          {neither && <div style={{ ...tabular, fontWeight: 500, fontSize: 13, marginTop: 2 }}>{neither}</div>}
        </div>
      );
    };
    /** What a group's numbers rest on. */
    const noteFor = (g: VsRow["group"]): string | null => {
      const theirs = other![sport]!;
      const whoseYear = [self ? "your" : meName + "’s", theirName + "’s"];
      if (g === "Scores") {
        const of = (x: YearSide, i: number) => rival ? `${x.scores?.scored || 0} of ${whoseYear[i]} ${x.played}` : `${x.scores?.scored || 0} of ${x.played} in ${i ? vs : year}`;
        return (side.scores?.scored || 0) < side.played || (theirs.scores?.scored || 0) < theirs.played ? `Only from matches with a score: ${of(side, 0)} and ${of(theirs, 1)}.` : null;
      }
      if (g === "Same opponents") return "Green is the better win rate against that person, however many times they played.";
      if (g !== "Matches" || !vsRows.some((x) => x.label.startsWith("Record v top"))) return null;
      const names = (r: Recap) => {
        const l = topPlayers(r, two).map((id) => distinctFirstName(byId[id], players));
        return l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0] || "nobody";
      };
      const a = topPlayers(recap, two), b = topPlayers(other!, two);
      return a.join() === b.join()
        ? `${a.length === 3 ? "Top 3" : "Top players"}${rival ? ` besides ${self ? "you" : "these"} two` : ""}: ${names(recap)}.`
        : `Top players: ${names(recap)} in ${year}; ${names(other!)} in ${vs}.`;
    };
    const columns = "minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, 1fr)";
    return (
      <div ref={top} className="sw-overlay-inner" style={wrap}>
        <SubHeader title="Compare" onBack={() => setComparing(false)} />
        <SurfaceCard className="sw-hero" pad="20px 12px">
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)", alignItems: "center", gap: 8 }}>
            <Face player={me} name={meName} year={year} years={sportYears[sport]} onYear={setYear} />
            <span style={{ fontFamily: body, fontWeight: 500, fontSize: 15, color: FEED_TEXT_MID }}>v</span>
            <Face player={rival || me} name={theirName} year={vs} years={others} onYear={setAgainst} onChange={() => setChoosing(true)} />
          </div>
          {(met || each.length > 0) && (
            <div style={{ ...rule, display: "grid", gridTemplateColumns: met ? "1fr 1fr" : "1fr", alignItems: "start" }}>
              {met && (met.w + met.d + met.l > 0
                ? <Tap onTap={tap({ with: rivalId! })} label="Show their matches against each other" style={{ width: "100%" }}>{half("Head to head", met.w, met.l, met.d ? `${met.d} drawn` : "", "")}</Tap>
                : half("Head to head", 0, 0, "", `Didn’t play in ${year}`))}
              {half("Same opponents", greens("a"), greens("b"), level ? `${level} level` : "", "Nobody in common")}
            </div>
          )}
        </SurfaceCard>
        {(["Same opponents", "Matches", "Scores", "In the club"] as const).map((g) => {
          const found = vsRows.filter((x) => x.group === g);
          const cut = g === "Same opponents" && !allEach && found.length > EACH_SHOWN;
          const rows = cut ? found.slice(0, EACH_SHOWN) : found;
          return rows.length > 0 && (
            <div key={g} style={{ marginTop: 22 }}>
              <GroupLabel>{g}</GroupLabel>
              <GroupCard>
                {rows.map((x, i) => (
                  <div key={x.key || x.label} style={{ display: "grid", gridTemplateColumns: columns, alignItems: "center", borderTop: i ? "1px solid " + LINE : "none" }}>
                    {number(x, "a")}
                    <span style={{ textAlign: "center", fontFamily: body, fontWeight: 500, fontSize: 14, color: FEED_TEXT_MID }}>{x.label}</span>
                    {number(x, "b")}
                  </div>
                ))}
                {cut && <button type="button" onClick={() => setAllEach(true)} style={{ width: "100%", padding: "13px 16px", background: "none", border: "none", borderTop: "1px solid " + LINE, fontFamily: body, fontWeight: 600, fontSize: 14, color: FEED_TEXT_HI, cursor: "pointer" }}>Show all {found.length}</button>}
              </GroupCard>
              {noteFor(g) && <div style={{ ...tabular, fontFamily: body, fontWeight: 500, fontSize: 13, lineHeight: 1.45, color: FEED_TEXT_MID, margin: "8px 16px 0" }}>{noteFor(g)}</div>}
            </div>
          );
        })}
        <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, textAlign: "center", marginTop: 14 }}>Green is the better one. Tap a number to see the matches.</div>
        {sheets}
      </div>
    );
  }

  return (
    <div ref={top} className="sw-overlay-inner" style={wrap}>
      <SubHeader title={whose + " " + recap.year} onBack={onBack} />
      {years.length > 1 && <YearPills years={years} on={year} onPick={(y) => { setYear(y); setNote(""); }} label="Which year" />}
      {recap.singles && recap.doubles && <div style={{ margin: "-6px -16px 14px" }}><ModeSwitch mode={sport} onMode={setSport} /></div>}

      <SurfaceCard className="sw-hero" pad="20px 16px">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Avatar player={me} size={48} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: body, fontWeight: 700, fontSize: 18, color: FEED_TEXT_HI, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{fullNameOf(me)}</div>
            <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{clubName} · {sport}</div>
          </div>
          <Tap onTap={tap("form")} label="Show the last five" style={{ padding: "10px 0 10px 10px", margin: "-10px 0" }}><FormDots form={side.form} />{side.form.length > 1 && <span style={{ display: "block", textAlign: "right", fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 3 }}>old → new</span>}</Tap>
        </div>
        <div style={{ ...rule, display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
          {big(side.w, "won", FEED_LIME, "won")}{big(side.d, "drawn", FEED_TEXT_HI, "drawn")}{big(side.l, "lost", FEED_LOST, "lost")}
        </div>
        <div style={{ ...rule, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>{tiles}</div>
        {rankings.length > 0 && (
          <div style={{ ...rule, display: "grid", gridTemplateColumns: rankings.map(() => "1fr").join(" "), gap: 6 }}>
            {rankings.map((x) => (x.label === clubName ? small(x.value, "in the club", "place") : small(x.value, x.label, "rating", recap.ratingChange != null ? `${signed(recap.ratingChange)} ${open ? "this year" : "in " + year}` : undefined)))}
          </div>
        )}
        <div style={rule}>
          <div style={{ textAlign: "center", fontFamily: body, fontWeight: 600, fontSize: 13, color: FEED_TEXT_MID, marginBottom: 12 }}>Head to head in {recap.year}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
            {person(lead.length, "ahead", FEED_LIME)}{person(level.length, "level", FEED_TEXT_HI)}{person(behind.length, "behind", FEED_LOST)}
          </div>
        </div>
      </SurfaceCard>

      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, textAlign: "center", marginTop: 10 }}>Tap any number to see who and when.</div>
      {open && (
        <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, textAlign: "center", marginTop: 2 }}>
          Any match {self ? "you play" : "they play"} before New Year is added to this.
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
      <button onClick={share} disabled={busy} className="sw-filled" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: FEED_LIME, color: FEED_LIME_INK, border: "none", borderRadius: 14, padding: 14, fontFamily: body, fontWeight: 600, fontSize: 15, cursor: "pointer", opacity: busy ? 0.55 : 1 }}>
        <Share size={16} strokeWidth={2} />{busy ? "Making the card…" : (self ? "Share my " : "Share their ") + recap.year}
      </button>
      {canPick && (
        <button type="button" onClick={() => setChoosing(true)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "none", color: FEED_TEXT_HI, border: "1.5px solid " + FEED_TEXT_HI, borderRadius: 14, padding: 13, fontFamily: body, fontWeight: 600, fontSize: 15, cursor: "pointer" }}>
          <Users size={16} strokeWidth={2} />Compare
        </button>
      )}
      </div>
      {note && <div style={{ fontFamily: body, fontSize: 12, color: FEED_TEXT_MID, marginTop: 6, textAlign: "center" }}>{note}</div>}

      {facts.length > 0 && factCard("The year in short", facts)}
      {scores.length > 0 && factCard("The scores", allScores ? scores : scores.slice(0, SCORES_SHOWN), !allScores && scores.length > SCORES_SHOWN ? () => setAllScores(true) : undefined)}
      {scores.length > 0 && partScored && (
        <div style={{ ...tabular, fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, margin: "8px 16px 0" }}>
          From the {partScored} matches with a score.
        </div>
      )}

      {sheet && <HeadToHeadSheet group={sheet} lead={lead} behind={behind} level={level} self={self} onClose={() => setSheet(null)} onOpen={openPerson} year={year} />}
      {sheets}
    </div>
  );
}
