import { isLegacyClaimed, isLegacyRejected, REJECTED_KEEP_MS, isUnconfirmedResult } from "./matchStatus";
import { computeAchievements } from "@/core/achievements";

// In-app only — no push, no persisted read/unread state. Two tiers:
// "needs action" is always live (it's just filtering matches, so it can
// never go stale or drift from reality), "recent" is a 7-day rolling window
// over things that already carry their own real timestamp, so nothing new
// has to be logged or kept in sync to support this.
const RECENT_WINDOW_MS = 7 * 86400000;

export interface Notification {
  id: string;
  icon: string;
  text: string;
  date: number;
  // Anything that isn't "none" is something waiting on you, and that's what
  // the bell's count means. "none" is news you can read or ignore.
  action: "confirm" | "edit" | "none" | "friend" | "review" | "recap";
  matchId?: string;
}

export function computeLocalNotifications(meId: string, players: any[], matches: any[], posts: any[], nameOf: (id: string) => string, organiser = false): Notification[] {
  const out: Notification[] = [];
  const now = Date.now();
  const nm = (id: string) => { const p = players.find((x) => x.id === id); return p ? p.name + (p.last ? " " + p.last : "") : nameOf(id); };

  matches.filter((m) => isUnconfirmedResult(m) && (m.p1 === meId || m.p2 === meId) && m.reportedBy !== meId).forEach((m) => {
    const other = nm(m.p1 === meId ? m.p2 : m.p1);
    out.push({ id: "confirm_" + m.id, icon: "⏳", text: `${other} logged a result — confirm or dispute it`, date: m.loggedAt || m.date, action: "confirm", matchId: m.id });
  });

  // A legacy year somebody claimed against you: yours to agree, never
  // settled by a timer (core/matchStatus.ts).
  matches.filter((m) => isLegacyClaimed(m) && (m.p1 === meId || m.p2 === meId) && m.reportedBy !== meId).forEach((m) => {
    const other = nm(m.p1 === meId ? m.p2 : m.p1);
    const year = new Date(m.date).getFullYear();
    out.push({ id: "legacy_" + m.id, icon: "🏛️", text: `${other} added a legacy result from ${year} — agree it if it's right`, date: m.loggedAt || m.date, action: "confirm", matchId: m.id });
  });

  // An organiser answers a claim for somebody with no account to answer it.
  if (organiser) {
    matches.filter((m) => isLegacyClaimed(m) && m.reportedBy !== meId).forEach((m) => {
      const others = players.filter((p) => (p.id === m.p1 || p.id === m.p2) && p.id !== m.reportedBy);
      if (!others.length || others.some((p) => p.auth_id)) return;
      out.push({ id: "legacy_" + m.id, icon: "🏛️", text: `${nm(m.reportedBy)} added a legacy result from ${new Date(m.date).getFullYear()} against ${others.map((p) => nm(p.id)).join(" and ")} — confirm it for them, or say it's not right`, date: m.loggedAt || m.date, action: "confirm", matchId: m.id });
    });
  }

  // A legacy year you claimed that they said wasn't right: it's gone from
  // both profiles, and you're told who and which year.
  matches.filter((m) => isLegacyRejected(m) && m.reportedBy === meId && (m.deleteRequestedAt || 0) > now - REJECTED_KEEP_MS).forEach((m) => {
    const other = nm(m.p1 === meId ? m.p2 : m.p1);
    out.push({ id: "legacyno_" + m.id, icon: "🏛️", text: `${other} said your legacy result from ${new Date(m.date).getFullYear()} wasn't right, so it's been taken off`, date: m.deleteRequestedAt || now, action: "none" });
  });

  matches.filter((m) => m.pendingEdit && m.pendingEdit.proposedBy !== meId && (m.p1 === meId || m.p2 === meId)).forEach((m) => {
    const proposer = nm(m.pendingEdit.proposedBy);
    out.push({ id: "edit_" + m.id, icon: "✏️", text: `${proposer} proposed a change to your match — review it`, date: m.pendingEdit.proposedAt || now, action: "edit", matchId: m.id });
  });

  // A requested delete goes through on its own after 24 hours, on whichever
  // client happens to be open, and used to do it without telling anybody.
  // That is how two August matches went missing and weren't noticed for three
  // weeks. A match being removed from someone's record is the single most
  // destructive thing the app does on a timer, so it says so — to both
  // sides, including the person who asked, since a mis-tap is exactly the
  // case that needs catching.
  matches.filter((m) => m.deleteRequestedAt && m.deleteRequestedBy && (m.p1 === meId || m.p2 === meId)).forEach((m) => {
    const other = nm(m.p1 === meId ? m.p2 : m.p1);
    const mine = m.deleteRequestedBy === meId;
    const left = m.deleteRequestedAt + 24 * 3600 * 1000 - now;
    const when = left <= 0 ? "any moment now" : left < 3600 * 1000 ? "within the hour" : `in about ${Math.ceil(left / 3600000)}h`;
    out.push({
      id: "del_" + m.id,
      icon: "🗑️",
      text: mine
        ? `You asked to delete your match with ${other} — it goes for good ${when} unless you cancel`
        : `${other} asked to delete your match — it goes for good ${when} unless you say no`,
      date: m.deleteRequestedAt,
      action: "edit",
      matchId: m.id,
    });
  });

  const myAchievements = computeAchievements(meId, matches);
  myAchievements.filter((a) => a.achieved && a.date && now - a.date <= RECENT_WINDOW_MS).forEach((a) => {
    out.push({ id: "ach_" + a.id, icon: a.icon, text: `Achievement unlocked: ${a.label}`, date: a.date!, action: "none" });
  });

  (posts || []).filter((p) => p.isAnnouncement && p.by !== meId && now - p.date <= RECENT_WINDOW_MS).forEach((p) => {
    out.push({ id: "ann_" + p.id, icon: "📌", text: `${nm(p.by)}: ${p.text}`, date: p.date, action: "none" });
  });

  players.filter((p) => p.auth_id && p.claimedAt && p.id !== meId && now - p.claimedAt <= RECENT_WINDOW_MS).forEach((p) => {
    out.push({ id: "claim_" + p.id, icon: "🤝", text: `${p.name}${p.last ? " " + p.last : ""} claimed their profile`, date: p.claimedAt, action: "none" });
  });

  return out.sort((a, b) => b.date - a.date);
}
