"use client";
import React, { useEffect, useMemo, useState } from "react";
import { onSide } from "@/core/trophyTimeline";
import { listApprovedTrophiesForPlayer, type Trophy } from "@/lib/trophies";
import { YearTag } from "@/components/recap/YearCards";
import { PartnersCard } from "@/components/doubles/PartnersCard";
import { ordinal } from "@/lib/format";
import { computeDoubles, DOUBLES_PROVISIONAL_GAMES, type DoublesMatch } from "@/core/doubles/elo";
import { doublesPlace, rankedDoubles } from "@/core/doubles/standings";
import { bestDoublesWins, doublesHistory, opponentRecords, overallWinRate } from "@/core/doubles/profile";
import { DoublesBestWins, DoublesHistory, DoublesRecordAgainst } from "@/components/doubles/DoublesProfileSections";
import {
  FEED_CARD, FEED_LIME, FEED_MUTED_FILL, FEED_RADIUS, FEED_TEXT_HI, FEED_TEXT_MID,
  LINE, body, display, tabular,
} from "@/lib/theme";

/**
 * The doubles half of Profile — Appendix C.
 *
 * Its own W-D-L, last five, win rate, streaks, position and doubles Elo, then
 * the Partners card. The singles half is a different component entirely and
 * this never touches it.
 *
 * THE LAST-FIVE BARS ARE HEIGHT-BY-OPPOSITION, which is what the appendix
 * labels them: "height = opponents' level". Singles uses the opponent's
 * recorded level at the time, via levelAt. Doubles cannot — a pair has no
 * level, and averaging two dropdown guesses is arithmetic on a guess, which
 * is the exact objection matchGrade.ts raises against sub-levels.
 *
 * So the height here is the opposing PAIR'S DOUBLES RATING at the time, which
 * is measured rather than claimed. It is a different quantity from the
 * singles bars and it is honest about being one; what it must not do is look
 * identical while meaning something softer.
 */

interface Props {
  players: any[];
  matches: DoublesMatch[];
  playerId: string;
  leagueName: string;
  /** Tap a name to see that person's profile. */
  onOpenProfile?: (id: string) => void;
  /** Tap a result to see — and, if allowed, correct — the match. */
  onOpenMatch?: (matchId: string) => void;
  /** False when reading somebody else's — the empty state speaks to them. */
  isMe?: boolean;
  /** Their singles, for the year cards, which hold both. */
  singlesMatches?: any[];
}

const NO_SINGLES: any[] = [];
const pct = (n: number) => Math.round(n * 100);

export function DoublesProfile({ players, matches, playerId, leagueName, onOpenProfile, onOpenMatch, isMe = true, singlesMatches = NO_SINGLES }: Props) {
  const stats = useMemo(() => computeDoubles(matches), [matches]);

  const played = stats.played[playerId] || 0;
  const won = stats.won[playerId] || 0;
  const lost = stats.lost[playerId] || 0;
  const drawn = stats.drawn[playerId] || 0;

  // The Table's ordering, from core, so this "3rd of 8" and the Table's
  // place for the same person cannot differ on a tie.
  const ranked = useMemo(() => rankedDoubles(stats, players), [players, stats]);
  const place = doublesPlace(stats, players, playerId) ?? 0;

  // One pass for the three lists below, so they cannot disagree about what a
  // match was. See core/doubles/profile.ts.
  const history = useMemo(() => doublesHistory(matches, stats, playerId), [matches, stats, playerId]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  // Their doubles honours, for the history below. A failed read just leaves
  // the history without them.
  const authId = (players.find((p: any) => p.id === playerId) as any)?.auth_id ?? null;
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  useEffect(() => {
    let alive = true;
    listApprovedTrophiesForPlayer(playerId, authId)
      .then((t) => { if (alive) setTrophies(t.filter((x) => x.kind === "trophy" && onSide(x, "doubles"))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [playerId, authId]);
  const provisional = played < DOUBLES_PROVISIONAL_GAMES;
  const streak = stats.currentStreak[playerId] || 0;

  /**
   * Each of the last five, with the opposing pair's rating as it stood at the
   * time — taken from the deltas, which already record `before` per player.
   * Recomputing it here would be a second implementation of the same replay.
   */
  const last5 = useMemo(() => {
    const mine = matches
      .filter((m) => [...m.teamA, ...m.teamB].includes(playerId) && (m.status === undefined || m.status === "confirmed"))
      .sort((a, b) => a.playedAt - b.playedAt)
      .slice(-5);
    return mine.map((m) => {
      const onA = m.teamA.includes(playerId);
      const opp = onA ? m.teamB : m.teamA;
      // An unknown opponent was never rated, so they stand at 1500 -- the same
      // number the engine used for them in the team average.
      const before = (id: string | null) => id == null ? 1500 : stats.deltas.find((d) => d.matchId === m.id && d.playerId === id)?.before ?? 1500;
      const oppRating = (before(opp[0]) + before(opp[1])) / 2;
      const outcome: "w" | "d" | "l" =
        m.winner === "draw" ? "d" : (m.winner === "A") === onA ? "w" : "l";
      return { outcome, oppRating };
    });
  }, [matches, playerId, stats]);

  // Scaled across this player's own five, not the whole league: the bar is a
  // comparison between these five nights out, which is what somebody reads it
  // as. A league-wide scale would flatten all five into the same height for
  // anybody who plays similar opposition — which is most people.
  const lo = Math.min(...last5.map((x) => x.oppRating), 1500);
  const hi = Math.max(...last5.map((x) => x.oppRating), 1500);
  const barHeight = (r: number) => {
    if (hi - lo < 1) return 18;
    return 12 + Math.round(((r - lo) / (hi - lo)) * 12);
  };

  const rule = <div style={{ height: 1, background: LINE, margin: "16px 0" }} />;
  const numeral = (v: React.ReactNode, label: string, colour?: string) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ fontFamily: display, fontWeight: 700, fontSize: 50, lineHeight: 1, letterSpacing: -1, color: colour || FEED_TEXT_HI, ...tabular }}>{v}</div>
      <div style={{ fontFamily: body, fontSize: 13, color: FEED_TEXT_MID }}>{label}</div>
    </div>
  );
  const row = (label: string, value: React.ReactNode, accent?: boolean) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", gap: 10 }}>
      <span style={{ fontFamily: body, fontSize: 15, color: FEED_TEXT_MID }}>{label}</span>
      <span style={{ fontFamily: display, fontSize: 20, fontWeight: 700, color: accent ? FEED_LIME : FEED_TEXT_HI, ...tabular }}>{value}</span>
    </div>
  );

  if (!played) {
    return (
      <div style={{ margin: "12px 16px 0", padding: 22, borderRadius: FEED_RADIUS, background: FEED_CARD, fontFamily: body, fontSize: 15, color: FEED_TEXT_MID, lineHeight: 1.5 }}>
        {isMe
          ? "No doubles matches yet. Log one and this fills in."
          : `${(players.find((p) => p.id === playerId)?.name || "They").trim()} hasn't played any doubles yet.`}
      </div>
    );
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "12px 16px 0" }}>
        <YearTag playerId={playerId} players={players} matches={singlesMatches} doubles={matches} clubName={leagueName} self={isMe} sport="doubles" />
      </div>
      <div style={{ margin: "12px 16px 0", padding: "22px 18px", borderRadius: FEED_RADIUS, background: FEED_CARD, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-start", gap: 14 }}>
          {numeral(won, "won", FEED_LIME)}
          <div style={{ width: 14, height: 2, background: FEED_MUTED_FILL, marginTop: 24 }} />
          {numeral(drawn, "drawn")}
          <div style={{ width: 14, height: 2, background: FEED_MUTED_FILL, marginTop: 24 }} />
          {numeral(lost, "lost", "var(--lost)")}
        </div>

        <div style={{ height: 1, background: LINE, margin: "20px 0 16px" }} />

        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: body, fontSize: 12, color: FEED_TEXT_MID }}>
          <span>Last 5</span><span>height = opponents&apos; rating</span>
        </div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, height: 34, marginTop: 12 }}>
          {last5.map((x, i) => (
            <span
              key={i}
              style={{
                width: 10, height: barHeight(x.oppRating), borderRadius: 3,
                background: x.outcome === "w" ? FEED_LIME : x.outcome === "l" ? FEED_MUTED_FILL : LINE,
              }}
            />
          ))}
        </div>

        {rule}

        <div style={{ display: "flex", justifyContent: "space-around", textAlign: "center" }}>
          <div>
            <div style={{ fontFamily: display, fontWeight: 700, fontSize: 24, color: FEED_TEXT_HI, ...tabular }}>
              {pct(played ? won / played : 0)}%
            </div>
            <div style={{ fontFamily: body, fontSize: 12, color: FEED_TEXT_MID, marginTop: 2 }}>win rate</div>
          </div>
          <div>
            {/* W or L, and coloured by which. It used to print the length
                alone in the win colour, so three straight losses read as a
                big lime 3 -- a losing run dressed as a winning one. */}
            <div style={{ fontFamily: display, fontWeight: 700, fontSize: 24, color: streak > 0 ? FEED_LIME : streak < 0 ? "var(--lost)" : FEED_TEXT_HI, ...tabular }}>
              {streak > 0 ? `W${streak}` : streak < 0 ? `L${-streak}` : "–"}
            </div>
            <div style={{ fontFamily: body, fontSize: 12, color: FEED_TEXT_MID, marginTop: 2 }}>current streak</div>
          </div>
          <div>
            <div style={{ fontFamily: display, fontWeight: 700, fontSize: 24, color: FEED_TEXT_HI, ...tabular }}>
              {stats.bestStreak[playerId] || 0}
            </div>
            <div style={{ fontFamily: body, fontSize: 12, color: FEED_TEXT_MID, marginTop: 2 }}>best streak</div>
          </div>
        </div>

        <div style={{ height: 1, background: LINE, margin: "16px 0 6px" }} />

        {row(
          `Doubles · ${leagueName}`,
          // "1st of 1" is a place in a table of one: true, and says nothing
          // (brief item 4). A place shows once there is somebody to be above.
          provisional
            ? `${DOUBLES_PROVISIONAL_GAMES - played} more ${DOUBLES_PROVISIONAL_GAMES - played === 1 ? "match" : "matches"} to rank`
            : ranked.length < 2 ? "The only one ranked so far" : `${ordinal(place)} of ${ranked.length}`,
          true,
        )}
        {row("Doubles Elo", Math.round(stats.elo[playerId] ?? 0).toLocaleString())}
      </div>

      <PartnersCard players={players} matches={matches} playerId={playerId} overall={overallWinRate(history)} onOpenProfile={onOpenProfile} />
      <DoublesBestWins wins={bestDoublesWins(history)} byId={byId} onOpenProfile={onOpenProfile} onOpenMatch={onOpenMatch ? (r) => onOpenMatch(r.match.id) : undefined} />
      <DoublesRecordAgainst records={opponentRecords(history)} byId={byId} onOpenProfile={onOpenProfile} />
      <DoublesHistory rows={history} trophies={trophies} byId={byId} onOpenProfile={onOpenProfile} onOpenMatch={onOpenMatch ? (r) => onOpenMatch(r.match.id) : undefined} />
    </>
  );
}
