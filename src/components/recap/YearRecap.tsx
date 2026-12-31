"use client";
import React, { useMemo, useState } from "react";
import { ChevronRight, Share } from "lucide-react";
import { ModeSwitch } from "@/components/doubles/ModeSwitch";
import { SubHeader } from "@/components/layout/SubHeader";
import { HeadToHeadLists, HeadToHeadSheet, type H2HGroup } from "@/components/profile/HeadToHeadRecord";
import type { OpponentRecord } from "@/components/profile/OpponentRecords";
import { Avatar } from "@/components/ui/Avatar";
import { GroupCard, GroupLabel } from "@/components/ui/Grouped";
import { FormDots, SurfaceCard } from "@/components/ui/Surfaces";
import { levelNow } from "@/core/levels";
import type { H2HRecord } from "@/core/rivals";
import { yearListing, type YearList } from "@/core/yearLists";
import type { YearRecap as Recap, YearSide } from "@/core/yearRecap";
import { shareOf, type ScorePick, type YearScores } from "@/core/yearScores";
import { YearListSheet } from "@/components/recap/YearListSheet";
import { formatMatchDate, fullNameOf, ordinal } from "@/lib/format";
import { shareProfileCard } from "@/lib/shareCard";
import {
  FEED_CARD, FEED_HERO, FEED_LIME, FEED_LIME_INK, FEED_ON_HERO, FEED_LOST, FEED_TEXT_HI, FEED_TEXT_MID, FORM_WIN, LINE, body, display, tabular, tight,
} from "@/lib/theme";

// Your year on one card (Sam, 2026-12-30). core/yearRecap.ts does all the
// counting; this only words it. The screen and the picture it shares are
// drawn from the same facts, so they cannot disagree.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const rec = (r: { w: number; d: number; l: number }) => `${r.w}–${r.d}–${r.l}`;
const count = (r: H2HRecord) => r.w + r.d + r.l;
const matchesWord = (n: number) => n + (n === 1 ? " match" : " matches");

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

interface VsRow { label: string; /** What a tap on either number lists. */ show: YearList; a: string; b: string; /** which side did better, when better means something */ better: "a" | "b" | null }

/** One year beside another. A dash is a number that year doesn't have, and
 *  is never beaten by one that does. */
function versus(a: Recap, b: Recap, sport: "singles" | "doubles", currentYear: number): VsRow[] {
  const A = sport === "singles" ? a.singles : a.doubles, B = sport === "singles" ? b.singles : b.doubles;
  if (!A || !B) return [];
  const rows: VsRow[] = [];
  const add = (label: string, list: YearList, x: number | null, y: number | null, show: (n: number) => string = String, judge: "high" | "low" | null = "high") => {
    if (x == null && y == null) return;
    const better = x == null || y == null || x === y || !judge ? null : (x > y) === (judge === "high") ? "a" : "b";
    rows.push({ label, show: list, a: x == null ? "–" : show(x), b: y == null ? "–" : show(y), better });
  };
  const pc = (n: number) => n + "%";
  const s = (side: YearSide, w: "sets" | "games") => side.scores ? shareOf(side.scores[w === "sets" ? "setsWon" : "gamesWon"], side.scores[w === "sets" ? "setsLost" : "gamesLost"]) : null;
  add("Played", "played", A.played, B.played, String, null);
  rows.push({ label: "Record", show: "played", a: rec(A), b: rec(B), better: null });
  add("Matches won", "winRate", A.winRate, B.winRate, pc);
  add("Unbeaten", "unbeaten", A.unbeatenRate, B.unbeatenRate, pc);
  add("Sets won", "sets", s(A, "sets"), s(B, "sets"), pc);
  add("Games won", "games", s(A, "games"), s(B, "games"), pc);
  if (A.scores?.bagelsWon || B.scores?.bagelsWon) add("6–0 sets won", "bagelsWon", A.scores?.bagelsWon ?? null, B.scores?.bagelsWon ?? null);
  add("Best run of wins", "run", A.bestRun, B.bestRun);
  rows.push({ label: "Ahead–behind", show: "people", a: `${A.ahead.length}–${A.behind.length}`, b: `${B.ahead.length}–${B.behind.length}`, better: null });
  if (sport === "singles") {
    // "1st" alone oversells a small table, and 1st of 4 isn't better than 4th
    // of 20: a winner only when both years ranked the same number of people.
    const place = (r: Recap) => (r.place ? `${ordinal(r.place.place)} of ${r.place.of}` : "–");
    if (a.place || b.place) rows.push({
      label: "Club place", show: "place", a: place(a), b: place(b),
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
  if (sport === "singles") {
    if (r.doubles) out.push({ label: "Doubles", value: matchesWord(r.doubles.played), sub: rec(r.doubles) });
  }
  return out;
}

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

export function YearRecap({ startYear, currentYear, startSport = "singles", years, sportYears, load: count, me, self, players, clubName, onBack }: {
  /** The year it opens on, and every year with a card, newest first. */
  startYear: number; years: number[];
  /** Today's year: games are still joining that one. */
  currentYear: number;
  startSport?: "singles" | "doubles";
  /** The years with any singles, and with any doubles: what there is to compare. */
  sportYears: { singles: number[]; doubles: number[] };
  /** Counts one year; only the years on screen are ever counted. */
  load: (year: number) => Recap | null;
  /** Whose years, and whether that is you. */
  me: any; self: boolean; players: any[]; clubName: string; onBack: () => void;
}) {
  const [year, setYear] = useState(startYear);
  const [against, setAgainst] = useState<number | null>(null);
  const [wanted, setSport] = useState<"singles" | "doubles">(startSport);
  // Each year is counted once, until the matches change.
  const load = useMemo(() => {
    const seen = new Map<number, Recap | null>();
    return (y: number) => { if (!seen.has(y)) seen.set(y, count(y)); return seen.get(y) || null; };
  }, [count]);
  const recap = useMemo(() => load(year), [load, year]);
  // Whatever they picked, when this year has it; the other one when not.
  const sport: "singles" | "doubles" = recap?.[wanted] ? wanted : recap?.singles ? "singles" : "doubles";
  const others = sportYears[sport].filter((y) => y !== year);
  // Next to the year before unless they choose another.
  const vs = against != null && others.includes(against) ? against : others.find((y) => y < year) ?? others[others.length - 1] ?? null;
  const other = useMemo(() => (vs == null ? null : load(vs)), [load, vs]);
  const [sheet, setSheet] = useState<H2HGroup | null>(null);
  /** The list open over the card, and the year it is from. */
  const [listed, setListed] = useState<{ what: YearList; year: number } | null>(null);
  const [allAhead, setAllAhead] = useState(false);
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
  const from = (y: number) => (y === year ? recap : other);
  const listFor = (what: YearList, y = year) => { const r = from(y); return r ? yearListing(r, sport, what, nameOf) : null; };
  const list = listed && listFor(listed.what, listed.year);
  /** What a tap on a number does; nothing when there is no list behind it. */
  const tap = (what: YearList, y = year) => (listFor(what, y) ? () => setListed({ what, year: y }) : undefined);
  const facts = factsFor(recap, sport, nameOf);
  const scores = scoreFacts(side.scores, nameOf);
  const vsRows = other ? versus(recap, other, sport, currentYear) : [];
  const rankings = sport === "singles" ? [
    ...(recap.place ? [{ label: clubName, value: ordinal(recap.place.place) + " of " + recap.place.of }] : []),
    ...(recap.rating != null ? [{ label: open ? "rating now" : "rating, end of " + year, value: String(recap.rating) }] : []),
  ] : [];
  // The scores speak for the matches that had one; say how many that was.
  const partScored = side.scores && side.scores.scored < side.played ? `${side.scores.scored} of ${side.played}` : null;

  const openPerson = (id: string) => setListed({ what: { with: id }, year });

  const share = async () => {
    if (busy) return;
    setBusy(true); setNote("");
    try {
      const h2h = (l: OpponentRecord[]) => l.map((o) => ({ name: fullNameOf(o.player), w: o.w, d: o.d, l: o.l }));
      const r = await shareProfileCard({
        name: fullNameOf(me), photo: me?.avatarUrl || null, club: clubName,
        year: { year: recap.year, sport, mine: self, scored: partScored, facts: [...scoreFacts(side.scores, nameOf, true), ...facts, ...beforeFact(recap, sport)] },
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

  const factCard = (title: string, list: Fact[]) => (
    <div style={{ marginTop: 22 }}>
      <GroupLabel>{title}</GroupLabel>
      <GroupCard>
        {list.map((f, i) => (
          <button key={f.label} type="button" disabled={!f.show && f.label !== "Doubles"}
            onClick={() => { if (f.show) setListed({ what: f.show, year }); else { setSport("doubles"); setAllAhead(false); } }}
            style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", boxSizing: "border-box", padding: "12px 12px 12px 16px", background: "none", border: "none", borderTop: i ? "1px solid " + LINE : "none", textAlign: "left", color: "inherit", cursor: "pointer" }}>
            <span style={{ flexShrink: 0, maxWidth: "42%", fontFamily: body, fontWeight: 500, fontSize: 14, color: FEED_TEXT_MID }}>{f.label}</span>
            <span style={{ flex: 1, minWidth: 0, textAlign: "right" }}>
              <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 600, fontSize: 15, color: FEED_TEXT_HI }}>{f.value}</span>
              {f.sub && <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 1 }}>{f.sub}</span>}
            </span>
            <ChevronRight size={16} strokeWidth={2} color={FEED_TEXT_MID} style={{ flexShrink: 0 }} />
          </button>
        ))}
      </GroupCard>
    </div>
  );

  return (
    <div className="sw-overlay-inner" style={{ maxWidth: 620, margin: "0 auto", padding: "calc(env(safe-area-inset-top) + 16px) 16px 48px", boxSizing: "border-box" }}>
      <SubHeader title={whose + " " + recap.year} onBack={onBack} />
      {years.length > 1 && <YearPills years={years} on={year} onPick={(y) => { setYear(y); setAllAhead(false); setNote(""); }} label="Which year" />}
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

      <button onClick={share} disabled={busy} className="sw-filled" style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: FEED_LIME, color: FEED_LIME_INK, border: "none", borderRadius: 14, padding: 14, marginTop: 14, fontFamily: body, fontWeight: 600, fontSize: 15, cursor: "pointer", opacity: busy ? 0.55 : 1 }}>
        <Share size={16} strokeWidth={2} />{busy ? "Making the card…" : (self ? "Share my " : "Share their ") + recap.year}
      </button>
      {note && <div style={{ fontFamily: body, fontSize: 12, color: FEED_TEXT_MID, marginTop: 6, textAlign: "center" }}>{note}</div>}

      {scores.length > 0 && factCard("The scores", scores)}
      {scores.length > 0 && partScored && (
        <div style={{ ...tabular, fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, margin: "8px 16px 0" }}>
          From the {partScored} matches with a score.
        </div>
      )}

      {vs != null && vsRows.length > 0 && (
        <div style={{ marginTop: 22 }}>
          <GroupLabel>{year} v {vs}</GroupLabel>
          {others.length > 1 && <YearPills years={others} on={vs} onPick={setAgainst} label="Compare with" />}
          <GroupCard>
              <table style={{ ...tabular, width: "100%", borderCollapse: "collapse", fontFamily: body, fontSize: 15 }}>
                <thead><tr>{["", String(year), String(vs)].map((h, i) => <th key={i} style={{ padding: "12px 16px 8px", paddingLeft: i ? 0 : 16, textAlign: i ? "right" : "left", fontWeight: 700, color: FEED_TEXT_HI }}>{h}</th>)}</tr></thead>
                <tbody>
                  {vsRows.map((r) => (
                    <tr key={r.label} style={{ borderTop: "1px solid " + LINE }}>
                      <td style={{ padding: "11px 8px 11px 16px", fontWeight: 500, fontSize: 14, color: FEED_TEXT_MID }}>{r.label}</td>
                      {(["a", "b"] as const).map((k) => (
                        <td key={k} style={{ padding: 0, textAlign: "right", whiteSpace: "nowrap", fontWeight: r.better === k ? 700 : 500, color: r.better === k ? FORM_WIN : FEED_TEXT_HI }}><Tap onTap={tap(r.show, k === "a" ? year : vs)} label={`${r.label} ${k === "a" ? year : vs}: ${r[k]}`} style={{ width: "100%", padding: "11px 16px 11px 0", boxSizing: "border-box" }}>{r.better === k ? <span style={{ background: "var(--form-chip, transparent)", borderRadius: 8, padding: "2px 7px", margin: "-2px -7px" }}>{r[k]}</span> : r[k]}</Tap></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
          </GroupCard>
        </div>
      )}

      {facts.length > 0 && factCard("The year in short", facts)}

      <HeadToHeadLists lead={lead} behind={behind} level={level} self={self} showAllAhead={allAhead} onAllAhead={() => setAllAhead(true)} onOpen={openPerson} year={year} />
      {sheet && <HeadToHeadSheet group={sheet} lead={lead} behind={behind} level={level} self={self} onClose={() => setSheet(null)} onOpen={openPerson} year={year} />}
      {list && <YearListSheet list={list} byId={byId} meId={me?.id} onShow={(what) => setListed({ what, year: listed!.year })} onClose={() => setListed(null)} />}
    </div>
  );
}
