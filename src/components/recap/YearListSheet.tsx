"use client";
import React from "react";
import { ListSheet } from "@/components/profile/HeadToHeadRecord";
import { Avatar } from "@/components/ui/Avatar";
import { GroupCard, GroupLabel } from "@/components/ui/Grouped";
import type { H2HRecord } from "@/core/rivals";
import type { ListedMatch, YearList, YearListing } from "@/core/yearLists";
import { formatMatchDate, fullNameOf, ordinal } from "@/lib/format";
import { FEED_TEXT_HI, FEED_TEXT_MID, FORM_DRAW, FORM_LOSS, FORM_WIN, LINE, body, display, tabular } from "@/lib/theme";

// What opens when a number on a year card is tapped: who, when and the
// score. core/yearLists.ts decides which matches; this only draws them.

const WAY = { W: { word: "Won", colour: FORM_WIN }, D: { word: "Drew", colour: FORM_DRAW }, L: { word: "Lost", colour: FORM_LOSS } };

function Line({ player, title, sub, right, first, mark, onClick }: {
  player?: any; title: string; sub?: React.ReactNode; right: React.ReactNode; first: boolean;
  /** The person whose card this is, in the club's table. */
  mark?: boolean; onClick?: () => void;
}) {
  const inside = (
    <>
      <Avatar player={player} size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontFamily: body, fontWeight: mark ? 700 : 600, fontSize: 15, color: FEED_TEXT_HI }}>{title}</span>
        {sub && <span style={{ ...tabular, display: "block", fontFamily: body, fontWeight: 500, fontSize: 13, color: FEED_TEXT_MID, marginTop: 1 }}>{sub}</span>}
      </span>
      {right}
    </>
  );
  const style: React.CSSProperties = { display: "flex", alignItems: "center", gap: 12, width: "100%", boxSizing: "border-box", padding: "11px 16px", border: "none", borderTop: first ? "none" : "1px solid " + LINE, background: "none", textAlign: "left", color: "inherit" };
  return onClick
    ? <button type="button" onClick={onClick} style={{ ...style, cursor: "pointer" }}>{inside}</button>
    : <div style={style}>{inside}</div>;
}

const big = (text: string) => <span style={{ ...tabular, flexShrink: 0, whiteSpace: "nowrap", fontFamily: display, fontWeight: 700, fontSize: 20, color: FEED_TEXT_HI }}>{text}</span>;

export function YearListSheet({ list, byId, meId, onShow, onClose }: {
  list: YearListing; byId: Record<string, any>; meId?: string;
  /** Open another list in this one's place: a person's matches. */
  onShow: (what: YearList) => void; onClose: () => void;
}) {
  const nameOf = (id: string) => fullNameOf(byId[id]) || "Someone";
  const match = (m: ListedMatch, i: number) => {
    const how = WAY[m.noteWay || m.o];
    return (
      <Line key={m.id} first={i === 0} player={byId[m.opponents[0]]} title={m.opponents.map(nameOf).join(" and ") || "Someone"}
        sub={<>
          <span style={{ whiteSpace: "nowrap" }}>{formatMatchDate(m.date)}</span>
          {m.score && <> · <span>{m.score.replace(/-/g, "–")}</span></>}
          {m.partner && <span style={{ display: "block" }}>with {nameOf(m.partner)}</span>}
        </>}
        right={<span style={{ ...tabular, flexShrink: 0, whiteSpace: "nowrap", fontFamily: body, fontWeight: 700, fontSize: 15, color: how.colour, background: "var(--form-chip, transparent)", borderRadius: 8, padding: "2px 7px", marginRight: -7 }}>{m.note || how.word}</span>}
      />
    );
  };
  const person = (p: H2HRecord, i: number) => (
    <Line key={p.id} first={i === 0} player={byId[p.id]} title={nameOf(p.id)} sub={`${p.w + p.d + p.l} played`} right={big(`${p.w}–${p.d}–${p.l}`)} onClick={() => onShow({ with: p.id })} />
  );
  return (
    <ListSheet title={list.title} sub={list.sub} onClose={onClose}>
      {list.groups?.map((g, i) => (
        <div key={g.label} style={{ marginTop: i ? 20 : 0 }}>
          <GroupLabel>{g.label}</GroupLabel>
          <GroupCard>{g.people.map(person)}</GroupCard>
        </div>
      ))}
      {!list.groups && <GroupCard>
        {list.matches?.map(match)}
        {list.table?.map((t, i) => (
          <Line key={t.id} first={i === 0} player={byId[t.id]} title={nameOf(t.id)} mark={t.id === meId} sub={ordinal(t.place)} right={big(String(t.rating))} />
        ))}
        {list.people?.map(person)}
      </GroupCard>}
    </ListSheet>
  );
}
