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
import type { YearRecap as Recap } from "@/core/yearRecap";
import { formatMatchDate, fullNameOf, ordinal } from "@/lib/format";
import { shareProfileCard } from "@/lib/shareCard";
import {
  FEED_LIME, FEED_LIME_INK, FEED_LOST, FEED_TEXT_HI, FEED_TEXT_MID, LINE, body, display, tabular, tight,
} from "@/lib/theme";

// Your year on one card (Sam, 2026-12-30). core/yearRecap.ts does all the
// counting; this only words it. The screen and the picture it shares are
// drawn from the same facts, so they cannot disagree.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const rec = (r: { w: number; d: number; l: number }) => `${r.w}–${r.d}–${r.l}`;
const count = (r: H2HRecord) => r.w + r.d + r.l;
const matchesWord = (n: number) => n + (n === 1 ? " match" : " matches");

interface Fact { label: string; value: string; sub?: string }

function factsFor(r: Recap, sport: "singles" | "doubles", nameOf: (id: string) => string): Fact[] {
  const side = sport === "singles" ? r.singles : r.doubles;
  if (!side) return [];
  const out: Fact[] = [];
  if (sport === "singles") {
    if (r.bestWin) out.push({ label: "Best win", value: nameOf(r.bestWin.opponentId), sub: formatMatchDate(r.bestWin.date) });
    if (r.firstWins.length) {
      const names = r.firstWins.slice(0, 2).map(nameOf);
      const more = r.firstWins.length - names.length;
      out.push({ label: "Beaten for the first time", value: more ? names.join(", ") + ` and ${more} more` : names.join(" and ") });
    }
  } else if (r.doubles?.partner) {
    out.push({ label: "Partner of the year", value: nameOf(r.doubles.partner.id), sub: `${matchesWord(count(r.doubles.partner))} together · ${rec(r.doubles.partner)}` });
  }
  if (side.mostPlayed) out.push({ label: sport === "doubles" ? "Most faced" : "Most played", value: nameOf(side.mostPlayed.id), sub: `${matchesWord(count(side.mostPlayed))} · ${rec(side.mostPlayed)}` });
  if (side.nemesis) out.push({ label: "Nemesis", value: nameOf(side.nemesis.id), sub: rec(side.nemesis) });
  if (side.bestRun >= 2) out.push({ label: "Best run", value: side.bestRun + " wins in a row" });
  if (side.busiestMonth && side.busiestMonth.played >= 2) out.push({ label: "Busiest month", value: MONTHS[side.busiestMonth.month], sub: matchesWord(side.busiestMonth.played) });
  if (sport === "singles") {
    if (r.before) out.push({ label: `Next to ${r.year - 1}`, value: `${matchesWord(side.played)}, was ${r.before.played}`, sub: `Won ${side.winRate}%, was ${r.before.winRate}%` });
    if (r.doubles) out.push({ label: "Doubles", value: matchesWord(r.doubles.played), sub: rec(r.doubles) });
  }
  return out;
}

const signed = (n: number) => (n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0");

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

export function YearRecap({ recap, open, me, players, clubName, onBack }: {
  recap: Recap; open: boolean; me: any; players: any[]; clubName: string; onBack: () => void;
}) {
  const [sport, setSport] = useState<"singles" | "doubles">(recap.singles ? "singles" : "doubles");
  const [sheet, setSheet] = useState<H2HGroup | null>(null);
  const [allAhead, setAllAhead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const byId = useMemo(() => Object.fromEntries((players || []).map((p: any) => [p.id, p])), [players]);
  const side = (sport === "singles" ? recap.singles : recap.doubles) || recap.singles || recap.doubles;
  if (!side) return null;

  const nameOf = (id: string) => fullNameOf(byId[id]);
  const people = (list: H2HRecord[]): OpponentRecord[] =>
    list.map((r) => ({ player: byId[r.id], w: r.w, d: r.d, l: r.l, levelLabel: levelNow(byId[r.id])?.cat || undefined }));
  const lead = people(side.ahead), level = people(side.level), behind = people(side.behind);
  const facts = factsFor(recap, sport, nameOf);
  const rankings = sport === "singles" ? [
    ...(recap.place ? [{ label: clubName, value: ordinal(recap.place.place) + " of " + recap.place.of }] : []),
    ...(recap.ratingChange != null ? [{ label: "rating this year", value: signed(recap.ratingChange) }] : []),
  ] : [];

  const share = async () => {
    if (busy) return;
    setBusy(true); setNote("");
    try {
      const h2h = (l: OpponentRecord[]) => l.map((o) => ({ name: fullNameOf(o.player), w: o.w, d: o.d, l: o.l }));
      const r = await shareProfileCard({
        name: fullNameOf(me), photo: me?.avatarUrl || null, club: clubName,
        year: { year: recap.year, sport, facts },
        record: side, winRate: side.winRate, unbeatenRate: side.unbeatenRate,
        rankings, form: side.form, beats: h2h(lead), losesTo: h2h(behind),
        trophies: [], achievements: { done: [], total: 0 },
      });
      if (r === "saved") setNote("Saved as a picture. Find it in your downloads to share.");
    } catch (e: any) {
      setNote(e?.message || "Couldn't make the card.");
    }
    setBusy(false);
  };

  const big = (n: number, label: string, colour: string) => (
    <div style={{ textAlign: "center" }}>
      <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 50, lineHeight: 1, color: colour }}>{n}</div>
      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 6 }}>{label}</div>
    </div>
  );
  const small = (value: string, label: string) => (
    <div key={label} style={{ textAlign: "center", minWidth: 0 }}>
      <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 20, color: FEED_TEXT_HI, whiteSpace: "nowrap" }}>{value}</div>
      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
    </div>
  );
  const person = (n: number, group: H2HGroup, colour: string) => (
    <button type="button" key={group} disabled={!n} onClick={() => setSheet(group)} aria-label={n ? `Show the ${n} ${group}` : undefined}
      style={{ background: "none", border: "none", padding: 0, textAlign: "center", cursor: n ? "pointer" : "default", color: "inherit" }}>
      <div style={{ ...tabular, fontFamily: display, fontWeight: 700, fontSize: 28, lineHeight: 1, color: colour }}>{n}</div>
      <div style={{ fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 5 }}>{group}</div>
    </button>
  );
  const rule: React.CSSProperties = { borderTop: "1px solid " + LINE, marginTop: 16, paddingTop: 16 };
  const tiles = [small(String(side.played), "played"), small(side.winRate + "%", "won"), small(side.unbeatenRate + "%", "unbeaten")];

  return (
    <div className="sw-overlay-inner" style={{ maxWidth: 620, margin: "0 auto", padding: "calc(env(safe-area-inset-top) + 16px) 16px 48px", boxSizing: "border-box" }}>
      <SubHeader title={"Your " + recap.year} onBack={onBack} />
      {recap.singles && recap.doubles && <div style={{ margin: "-6px -16px 14px" }}><ModeSwitch mode={sport} onMode={setSport} /></div>}

      <SurfaceCard className="sw-hero" pad="20px 16px">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Avatar player={me} size={48} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: body, fontWeight: 700, fontSize: 18, color: FEED_TEXT_HI, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{fullNameOf(me)}</div>
            <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{clubName} · {sport}</div>
          </div>
          <FormDots form={side.form} />
        </div>
        <div style={{ ...rule, display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
          {big(side.w, "won", FEED_LIME)}{big(side.d, "drawn", FEED_TEXT_HI)}{big(side.l, "lost", FEED_LOST)}
        </div>
        <div style={{ ...rule, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>{tiles}</div>
        {rankings.length > 0 && (
          <div style={{ ...rule, display: "grid", gridTemplateColumns: rankings.map(() => "1fr").join(" "), gap: 6 }}>
            {rankings.map((x) => small(x.value, x.label === clubName ? "in the club" : x.label))}
          </div>
        )}
        <div style={rule}>
          <div style={{ textAlign: "center", fontFamily: body, fontWeight: 600, fontSize: 13, color: FEED_TEXT_MID, marginBottom: 12 }}>Head to head, this year</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
            {person(lead.length, "ahead", FEED_LIME)}{person(level.length, "level", FEED_TEXT_HI)}{person(behind.length, "behind", FEED_LOST)}
          </div>
        </div>
      </SurfaceCard>

      {open && (
        <div style={{ fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, textAlign: "center", marginTop: 10 }}>
          Any match you play before New Year is added to this.
        </div>
      )}

      <button onClick={share} disabled={busy} className="sw-filled" style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: FEED_LIME, color: FEED_LIME_INK, border: "none", borderRadius: 14, padding: 14, marginTop: 14, fontFamily: body, fontWeight: 600, fontSize: 15, cursor: "pointer", opacity: busy ? 0.55 : 1 }}>
        <Share size={16} strokeWidth={2} />{busy ? "Making the card…" : "Share my " + recap.year}
      </button>
      {note && <div style={{ fontFamily: body, fontSize: 12, color: FEED_TEXT_MID, marginTop: 6, textAlign: "center" }}>{note}</div>}

      {facts.length > 0 && (
        <div style={{ marginTop: 22 }}>
          <GroupLabel>The year in short</GroupLabel>
          <GroupCard>
            {facts.map((f, i) => (
              <div key={f.label} style={{ display: "flex", alignItems: "baseline", gap: 14, padding: "12px 16px", borderTop: i ? "1px solid " + LINE : "none" }}>
                <span style={{ flexShrink: 0, maxWidth: "42%", fontFamily: body, fontWeight: 500, fontSize: 14, color: FEED_TEXT_MID }}>{f.label}</span>
                <span style={{ flex: 1, minWidth: 0, textAlign: "right" }}>
                  <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 600, fontSize: 15, color: FEED_TEXT_HI }}>{f.value}</span>
                  {f.sub && <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 1 }}>{f.sub}</span>}
                </span>
              </div>
            ))}
          </GroupCard>
        </div>
      )}

      <HeadToHeadLists lead={lead} behind={behind} level={level} self showAllAhead={allAhead} onAllAhead={() => setAllAhead(true)} />
      {sheet && <HeadToHeadSheet group={sheet} lead={lead} behind={behind} level={level} self onClose={() => setSheet(null)} />}
    </div>
  );
}
