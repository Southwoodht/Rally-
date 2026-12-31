import { CONFIRM_WINDOW_MS } from "@/core/matchStatus";

export const uid = () => Math.random().toString(36).slice(2, 10);

export const fmtDate = (ts) => new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// How a player is named on a card or a table row: their first name.
// Not the full name, which cannot wrap into the space these give it, and
// not the `nick` field, which is the joke one — a dice button fills it from
// a list containing "The Destroyer", and in Seacourt it holds "Cheese" for
// a player who is not the one everybody calls Cheese. One definition, so
// every screen names people the same way.
// "Evening, Sam". Boundaries at 12 and 18 because that is what people
// actually mean by them — not 17, which reads as evening to a clock and as
// mid-afternoon to anybody outside.
export const greetingFor = (name: string, at: Date = new Date()): string => {
  const h = at.getHours();
  const part = h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
  // First name only, everywhere (Sam, 2026-10-24): "Morning, Samuel", never
  // "Morning, Samuel Henry" when the fallback is an account's full name.
  const first = (name || "").trim().split(/\s+/)[0];
  return first ? part + ", " + first : part;
};

// The full name, for the few places with room for it and a reason to be
// precise — a best win is a thing you tell people about, and "Charlie" is
// two different players in this league.
//
// Built from trimmed parts rather than concatenated raw. "Samuel  Henry"
// appeared in a message with two spaces in it, and the cause is not the
// template — it is a first name stored with a trailing space, which
// concatenation faithfully preserves and which no amount of fixing at the
// call site would reach. One join, used everywhere, so the whole app is
// fixed at once and a badly typed name cannot produce a badly spaced one.
export const fullNameOf = (p: any): string => {
  if (!p) return "Someone";
  const parts = [p.name, p.last].map((x: any) => String(x ?? "").trim()).filter(Boolean);
  return parts.length ? parts.join(" ") : "Someone";
};

/**
 * "ZR" for Zaach Rodriguez. Two letters, not one.
 *
 * Sam, 2026-09-23: "maybe have their initials? Like zaach would be ZR." The
 * version this replaces was a single letter, and that is the difference
 * between a decoration and an identifier — Seacourt has a Charlie Henry and a
 * Charlie Easey, and "C" twice is the problem the app already has a rule
 * about. "CH" and "CE" are two different people at a glance.
 *
 * Takes either a player row or a name already assembled, because the three
 * places that draw a face have different things to hand: a player row, a
 * global aggregate keyed by account, and a thread with a display name.
 *
 * First and LAST word, not the first two — "Jamie Chevalier Watts" is JW, not
 * JC. Trimmed on the way in, because the stored names are not: Zaach's is
 * "Zaach " and a trailing space would otherwise take the second initial from
 * an empty string.
 */
export const initialsOf = (who: any): string => {
  const parts = typeof who === "string"
    ? who.split(/\s+/)
    : [who?.name, who?.last];
  const words = parts.map((x: any) => String(x ?? "").trim()).filter(Boolean);
  if (!words.length) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
};

/** "Jamie C-W" for "Jamie Chevalier-Watts": for a name with no room, instead
 *  of cutting it off part way through. */
export const firstAndInitials = (full: string): string => {
  const [first, ...rest] = full.trim().split(/\s+/);
  const last = rest.map((w) => w.split("-").filter(Boolean).map((x) => x[0].toUpperCase()).join("-")).join(" ");
  return last ? first + " " + last : first;
};

export const shortNameOf = (p: any): string => (p?.name || p?.nick || "Someone");

/**
 * A first name that cannot be confused: "Charlie" — unless somebody else in
 * `among` is also a Charlie, then "Charlie H" and "Charlie E" (brief item 4:
 * Compare said "Charlie has played 1 … Charlie has played 1"). Two people
 * sharing a first name AND a surname initial get the whole surname. With no
 * surname to go on, the full name is the honest answer. Never the nick
 * (§10: the nick field is a joke field).
 */
export const distinctFirstName = (p: any, among: any[]): string => {
  if (!p) return "Someone";
  const first = String(p.name || "").trim();
  if (!first) return fullNameOf(p);
  const key = (x: any) => String(x?.name || "").trim().toLowerCase();
  const clash = (among || []).filter((x) => x && x.id !== p.id && key(x) === first.toLowerCase());
  if (!clash.length) return first;
  const last = String(p.last || "").trim();
  if (!last) return fullNameOf(p);
  const initialTaken = clash.some((x) => String(x.last || "").trim()[0]?.toLowerCase() === last[0].toLowerCase());
  return initialTaken ? first + " " + last : first + " " + last[0].toUpperCase();
};

export const shortTier = (l) => (l ? l.cat.slice(0, 3) + " · " + l.sub : null);

/** Points share, a draw as half — what the old Record ranking sorts on. */
export const winPct = (r) => (r && r.gp ? (r.w + r.d * 0.5) / r.gp : 0);
/** What any "win rate" / "% won" on screen prints: wins over matches played.
 *  Not winPct, which counted draws as half and so put 71% on Sam's share
 *  card beside a profile that read 65% (2026-10-25). */
export const wonPct = (r) => (r && r.gp ? r.w / r.gp : 0);


export const D = (s) => new Date(s).getTime();

export const recordStr = (r) => (r.d > 0 ? r.w + "-" + r.d + "-" + r.l : r.w + "-" + r.l);

export const winnerLabel = (m, nameOf) => m.winner === "draw" ? nameOf(m.p1) + " drew " + nameOf(m.p2) : nameOf(m.winner === "p1" ? m.p1 : m.p2) + " beat " + nameOf(m.winner === "p1" ? m.p2 : m.p1);

// "auto-confirms in ~6h" / "auto-confirms in ~1 day" — makes the 24h rule
// concrete wherever a pending match or edit is shown, instead of just
// implying it. loggedAt is sourced from the match row's own created_at.
export const autoConfirmNote = (loggedAt: number | undefined | null) => {
  if (!loggedAt) return null;
  const remaining = loggedAt + CONFIRM_WINDOW_MS - Date.now();
  if (remaining <= 0) return "confirming automatically now…";
  const hrs = Math.ceil(remaining / 3600000);
  return hrs <= 1 ? "auto-confirms within the hour" : hrs < 24 ? `auto-confirms in ~${hrs}h` : `auto-confirms in ~${Math.round(hrs / 24)} ${Math.round(hrs / 24) === 1 ? "day" : "days"}`;
};

// Same shape as autoConfirmNote, for a pending delete request instead of a
// pending new result — "deletes automatically" rather than "confirms".
export const deleteTimeoutNote = (requestedAt: number | undefined | null) => {
  if (!requestedAt) return null;
  const remaining = requestedAt + 24 * 3600 * 1000 - Date.now();
  if (remaining <= 0) return "deleting automatically now…";
  const hrs = Math.ceil(remaining / 3600000);
  return hrs <= 1 ? "deletes automatically within the hour" : hrs < 24 ? `deletes automatically in ~${hrs}h` : "deletes automatically in ~1 day";
};

/**
 * The one way an upcoming match says when it is.
 *
 * "Sat 12 Sep 2026 · 2:00pm", always Europe/London. Every screen that shows a
 * booking uses this, because the alternative — and what was there before — is
 * each screen inventing its own, and one of them printing the raw timestamp.
 *
 * London rather than the device's zone on purpose: a club plays where the
 * club is. Somebody checking their fixtures from a hotel in Spain should read
 * the time they will actually turn up at, not that time shifted an hour.
 */
export function formatMatchDateTime(value: any): string {
  const d = new Date(value);
  if (!value || isNaN(d.getTime())) return "";
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", year: "numeric",
  }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", hour: "numeric", minute: "2-digit", hour12: true,
  }).format(d).replace(/\s?([ap])\.?m\.?/i, (_m, p) => p.toLowerCase() + "m");
  // en-GB renders "Sat, 12 Sept 2026"; the comma and the four-letter Sept are
  // both noise at this size.
  return day.replace(/,/g, "").replace(/\bSept\b/, "Sep") + " · " + time;
}

/** A past match's date. Same vocabulary, without a time nobody recorded. */
export function formatMatchDate(value: any): string {
  const d = new Date(value);
  if (!value || isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric",
  }).format(d).replace(/,/g, "").replace(/\bSept\b/, "Sep");
}

/**
 * "20m ago", "2h ago", "yesterday" — short enough to sit on a button.
 *
 * Lived in PendingConfirmationCard, which was the only thing that needed it
 * until Home's copy of the pending row was removed and the nudge moved into
 * the feed. Here now, where the other date wording is, rather than imported
 * across from a component.
 */
export function agoLabel(ms: number): string {
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return Math.max(1, mins) + "m ago";
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + "h ago";
  return "yesterday";
}

/**
 * "1st", "2nd", "3rd", "4th" — including the teens, which are the whole
 * reason this is a function and not a lookup on the last digit.
 *
 * The suffix is exported on its own because the Home rank card sets the
 * number at 64px and the suffix at 26 — two elements, so it needs the two
 * parts separately rather than a string it then has to pull apart.
 *
 * core/feedContext.ts has had a private copy of this since the feed was
 * written, and it stays there: core is deliberately free of imports from lib,
 * so that a file can move server-side later. This one is for components.
 */
export const ordinalSuffix = (n: number): string => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] || "th";
};

export const ordinal = (n: number): string => n + ordinalSuffix(n);

// A deleted account's player row (Sam, 2026-10-24): the results stay, the
// person goes. /api/account/delete renames the row to exactly this, with no
// surname, and marks it not playing. Never offered on the claim screen.
export const FORMER_PLAYER_NAME = "Former player";
export const isFormerPlayer = (p: any): boolean =>
  !!p && !p.auth_id && (p.name || "").trim() === FORMER_PLAYER_NAME && !(p.last || "").trim();
