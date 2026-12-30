"use client";
import { AppSkeleton, SkelRows } from "@/components/ui/Skeleton";
import { clearPendingComp, peekPendingComp } from "@/lib/compLink";
import { peopleCounts, peopleLine } from "@/core/rivals";
import { CONFIRM_WINDOW_MS, REJECTED_KEEP_MS, countsAsPlayed, isClaimed, isLegacy, isLegacyRejected, isShortMatch, isUnconfirmedResult } from "@/core/matchStatus";
import { PublicProfile } from "@/components/profile/PublicProfile";
import { setProfileOpener } from "@/lib/openProfile";
import React, { useCallback, useState, useEffect, useMemo, useRef } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock, HelpCircle, Lock, LogOut, MessageCircle, Plus, Search, Settings as Gear, Swords, Trophy, Tv, User, Users } from "lucide-react";
import { storage } from "@/lib/storage";
import { ClubAdminReview } from "@/components/admin/ClubAdminReview";
import { listMyAdminClubs } from "@/lib/clubs";
import { HeadToHead } from "@/components/compare/HeadToHead";
import { HelpGuide } from "@/components/help/HelpGuide";
import { History } from "@/components/games/History";
import { Home } from "@/components/home/Home";
import { LogResult } from "@/components/games/LogResult";
import { notifyFixture } from "@/lib/emailPrefs";
import { LeagueGamePrompt } from "@/components/games/LeagueGamePrompt";
import { leagueGameOptions, settleTie } from "@/core/leagueGame";
import { BottomNav } from "@/components/layout/BottomNav";
import { FirstTour } from "@/components/home/FirstTour";
import { GroupSheet } from "@/components/layout/GroupSheet";
import { SubHeader } from "@/components/layout/SubHeader";
import { MyProfile } from "@/components/profile/MyProfile";
import { ProfileModal } from "@/components/profile/ProfileModal";
import { venueLabel } from "@/lib/venues";
import { logMatchEdit, notifyMatchEdit, snapshotOf } from "@/lib/matchEdits";
import { PlayerSearch } from "@/components/social/PlayerSearch";
import { ChallengeSheet } from "@/components/profile/ChallengeSheet";
import { MatchDetail } from "@/components/games/MatchDetail";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { Friends } from "@/components/social/Friends";
import { LegacyProfile } from "@/components/profile/LegacyProfile";
import { ProfileScreen } from "@/components/profile/ProfileScreen";
import { Onboarding } from "@/components/settings/Onboarding";
import { YourMatches, type MatchesMode } from "@/components/matches/YourMatches";
import { LevelRepair } from "@/components/settings/LevelRepair";
import { PROVISIONAL_GAMES, globalKeyFor, globalRankFor } from "@/lib/globalTable";
import { leaveLeague, listMyLeagues, setLeagueLogo, setLeagueOpen, setLeaguePlace } from "@/lib/leagues";
import { myClubSummaries, myLeaguePlaces, type ClubSummary } from "@/lib/myLeaguePlaces";
import { RATING_UNIT_ALL, RATING_UNIT_SEASON, type Standing } from "@/components/home/StandingHero";
import { glickoStandings } from "@/core/glicko";
import { setLevelEstimate } from "@/lib/levelAdmin";
import { LeagueHub } from "@/components/settings/LeagueHub";
import { setLeagueFlags } from "@/lib/leagues";
import { Globe } from "@/components/ui/Globe";
import { MessageRobins } from "@/components/ui/MessageRobins";
import { ThemePicker } from "@/components/ui/ThemePicker";
import { RallyMark } from "@/components/ui/RallyMark";
import { useDoubles } from "@/components/doubles/useDoubles";
import { ModeSwitch } from "@/components/doubles/ModeSwitch";
import { DoublesCompare } from "@/components/doubles/DoublesCompare";
import { DoublesStandings } from "@/components/doubles/DoublesStandings";
import { DoublesEntry } from "@/components/doubles/DoublesEntry";
import { Mixer } from "@/components/doubles/Mixer";
import { ClubBoard } from "@/components/board/ClubBoard";
import type { MixerCourt } from "@/core/doubles/mixer";
import { DoublesProfile } from "@/components/doubles/DoublesProfile";
import { DoublesFixtures } from "@/components/doubles/DoublesFixtures";
import { Competitions, competitionLabel } from "@/components/competitions/Competitions";
import { FixturesPanel } from "@/components/games/FixturesPanel";
import { doublesCompetitionView, singlesCompetitionView } from "@/core/doubles/competitionAdapters";
import { leagueTable } from "@/core/doubles/competition";
import { useCompetitions } from "@/components/doubles/useCompetitions";
import { addCompetitionEntry, addLadderEntry, createCompetition, deleteCompetition, drawTies, finishCompetition, removeCompetitionEntry, renameCompetition, removeLadderEntry, setCompetitionDates } from "@/lib/doublesData";
import { backfillTies, divisionDates, tiesOutsideWindow } from "@/core/backfill";
import { Ladder } from "@/components/competitions/Ladder";
import { Divisions, type DivisionManage } from "@/components/competitions/Divisions";
import { PlanNextSeason } from "@/components/competitions/PlanNextSeason";
import type { ProposedDivision } from "@/core/promotion";
import { seasonHonours } from "@/core/seasonHonours";
import { LADDER_DAYS, type LadderChallenge } from "@/core/ladder";
import { computeGlicko, glickoSeed } from "@/core/glicko";
import { knockoutBracket, roundRobin, tiesReadyToDraw, totalRounds, withDeadlines, type Tie } from "@/core/doubles/competition";
import { Robin } from "@/components/ui/Robin";
import { Messages } from "@/components/social/Messages";
import { GlobalTable } from "@/components/table/GlobalTable";
import { nudgeAboutMatch, sendMessage, startThread, systemMessage, unreadMessageCount } from "@/lib/messages";
import { LeagueHome } from "@/components/table/LeagueHome";
import PlayerClaim from "@/components/auth/PlayerClaim";
import { Avatar } from "@/components/ui/Avatar";
import { START_ELO } from "@/core/constants";
import { computeStats } from "@/core/elo";
import { rankMaps } from "@/core/rank";
import { useScreenIn } from "@/components/ui/Motion";
import { buildSnapshots, weekEndingFor } from "@/core/snapshots";
import { alreadyRecorded, loadSnapshots, recordWeek } from "@/lib/rankSnapshots";
import { movementFor, type RankSnapshot } from "@/core/snapshots";
import { computeOfficial } from "@/core/official";
import { fmtDate, formatMatchDate, formatMatchDateTime, fullNameOf, greetingFor, isFormerPlayer, ordinal, shortNameOf, uid, winPct } from "@/lib/format";
import { seasonForScreens, useSeasons } from "@/components/seasons/useSeasons";
import { SeasonBanner } from "@/components/seasons/SeasonBanner";
import { SEASON_RANK_GAMES, addDays, dayNumber, isDueToClose, londonDay, londonDayStart } from "@/core/seasons";
import { sealTimeline, withLevelChange } from "@/core/levels";
import { decideLevelRequest, loadLevelRequests, requestLevelChange, setPlayerLevel, setPlayerStart, setPlayerName, setPlayerUtr, type LevelRequest } from "@/lib/levelAdmin";
import { levelForUtr } from "@/core/utr";
import { seasonClosedPost, seasonPodium } from "@/core/seasonStandings";
import { closeSeasonIfDue, createSeason, endSeason, updateSeason } from "@/lib/seasons";
import { DoublesScoreline } from "@/components/doubles/DoublesScoreline";
import { DoublesRoundup } from "@/components/doubles/DoublesRoundup";
import { doublesHome } from "@/core/doubles/home";
import { LevelRecheck } from "@/components/home/LevelRecheck";
import { SEED_GROUP_DATA } from "@/data/seed";
import { FRIENDLY_LEAGUE_ID, isFriendlyLeague } from "@/lib/leagueData";

/** Kept in step with the id Dashboard mounts for ?__dev_auto=1. */
const DEV_LEAGUE_ID = "g_debug";
const DEV_SEED_KEY = "g_main";
import { LoadingScreen, splashHasLifted } from "@/components/ui/LoadingScreen";
import { WhatsNew } from "@/components/home/WhatsNew";
import { YearRecap, YearRecapCard } from "@/components/recap/YearRecap";
import { recapWindow, recapYears, yearRecap } from "@/core/yearRecap";
import { RELEASE } from "@/lib/whatsNew";
import { predictProb } from "@/core/predict";
import { AUTO_CANCEL_DAYS, DEFAULT_DURATION_MINUTES } from "@/core/booking";
import { FEED_OVERLAY, BALL, CHALK, COURT, MUTED, PANEL, body, display, listCard, listRow, segmentOption, segmentTrack, wrap } from "@/lib/theme";
import { FEED_LIME, FEED_LIME_INK, FEED_RAISED, FEED_TEXT_MID, FEED_TEXT_HI, tabular } from "@/lib/theme";
import { SurfaceCard } from "@/components/ui/Surfaces";
import { supabase } from "@/lib/supabase";
import { normalizePlayerName } from "@/lib/historyImport";
import { fetchLeagueData, insertPlayerRow, syncFixtures, syncMatches, syncPlayers, syncPosts, updatePlayerRow } from "@/lib/leagueData";

type LeagueData = {
  players: any[];
  matches: any[];
  me: any;
  fixtures?: any[];
  posts?: any[];
};

const emptyLeagueData: LeagueData = { players: [], matches: [], fixtures: [], posts: [], me: null };

/**
 * The line under the opponent's name on Next Up.
 *
 * Sam's words, banded by the app's own prediction. It is the only place the
 * app talks to you rather than reports at you, so the bands are deliberately
 * coarse: nobody wants a different sentence for 61% and 62%, and a number
 * that precise would be pretending to a confidence the model does not have.
 *
 * Null when there is nothing to predict from — a first meeting is its own
 * kind of interesting and should not be dressed up as a coin flip.
 */
/**
 * "22–28 Sep", or "28 Sep – 4 Oct" when the week straddles a month.
 *
 * Europe/London like every other date in the app — a club plays where the
 * club is, and a week should not shift because somebody opened Rally from a
 * hotel in Spain. See format.ts.
 */
function rangeText(from: number, to: number): string {
  const fmt = (ts: number, withMonth: boolean) => {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/London", day: "numeric", ...(withMonth ? { month: "short" as const } : {}),
      }).format(new Date(ts));
    } catch { return ""; }
  };
  const monthOf = (ts: number) => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "short" }).format(new Date(ts)); } catch { return ""; } };
  const sameMonth = monthOf(from) === monthOf(to);
  return sameMonth
    ? fmt(from, false) + "–" + fmt(to, true)
    : fmt(from, true) + " – " + fmt(to, true);
}

/** players.id is the app's own short id; an account is a uuid. §6 records
 *  the same distinction biting trophies.player_id. */
const IS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function nextUpLine(pct: number | null): string {
  if (pct == null) return "First meeting. No history, no excuses.";
  if (pct >= 65) return "You're the favourite for a reason. Play like it.";
  if (pct >= 55) return "Slight edge. Don't hand it back.";
  if (pct >= 45) return "Coin flip. First to blink loses.";
  if (pct >= 35) return "Southwood's been wrong before.";
  return "Nobody's expecting this one. Show them.";
}

// The singles ladder card on Fixtures. Off for now (Sam, 2026-10-24: hide it
// for the coach, keep the code); true brings it straight back.
const SHOW_LADDER = false;

export default function RallyApp({ leagueId, leagueName, leagueRole, leagueJoinCode, displayName, onManageLeagues, doublesEnabled, competitionsEnabled, leagueCreatedBy, onLeagueFlags, clubLogo, clubPlace, clubs, clubSizes, onSwitchClub, onClubAction }: any) {
  const [groups, setGroups] = useState<Array<{ id: string; name: string; requireSetup?: boolean; season?: any }>>([]);
  const [gid, setGid] = useState<string | null>(null);
  const [gdata, setGdata] = useState<LeagueData>(emptyLeagueData);
  const [rankingMode, setRankingMode] = useState("overall");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState("home");
  // Set when you arrive at Compare from a Table row, so it opens on the two
  // of you rather than on two empty pickers.
  const [compareWith, setCompareWith] = useState<string | null>(null);
  // A head-to-head opened from a profile's Rivals card: who is on the left
  // (the profile's player, not always you), and where Back returns to.
  const [compareFrom, setCompareFrom] = useState<string | null>(null);
  const [h2hReturn, setH2hReturn] = useState<{ tab: string; profileId: string | null } | null>(null);
  // Standings or Compare, on the Table tab. Session only — a filter you
  // chose once is not a preference worth remembering across launches, and
  // opening the app into Compare would be answering a question nobody asked.
  const [tableMode, setTableMode] = useState<"standings" | "divisions" | "compare">("standings");
  // Which half of "Your matches" you arrived at. Session only, like the
  // Table's: the mode is decided by the link you followed, and remembering
  // it across launches would override that.
  const [matchesMode, setMatchesMode] = useState<MatchesMode>("quality");
  // Whose matches the screen is showing. Yours unless you opened it from
  // somebody else's profile.
  const [matchesFor, setMatchesFor] = useState<string | null>(null);
  // Where Back goes from the level-history screen. It is reached from two
  // places and should return to whichever one you came from.
  const [levelsFrom, setLevelsFrom] = useState("profile");
  const [snapshots, setSnapshots] = useState<RankSnapshot[]>([]);
  const [profileId, setProfileId] = useState(null);
  const [matchDetailId, setMatchDetailId] = useState<string | null>(null);
  const [legacyId, setLegacyId] = useState(null);
  const [profileYear, setProfileYear] = useState<"all" | number>("all");
  /**
   * Open somebody's profile.
   *
   * Anybody in this league gets the real one — the full profile with their
   * record, form, rivalries and history, rendered full screen rather than as
   * a sheet. Everything it needs is already loaded, so there is no fetch and
   * no flash of an empty page, and Back puts you exactly where you were.
   *
   * Routing every tap to /players/[id] was wrong and briefly shipped that
   * way. That page can only show what a stranger is allowed to read, so
   * sending league-mates to it quietly swapped the profile Sam knows for a
   * thinner one — a downgrade for the common case in order to serve the rare
   * one. The route is for people this app has no data on: somebody found in
   * search, or a friend in another club.
   */
  const openProfile = (id: any, year?: "all" | number) => {
    const known = (gdata.players || []).some((p) => p.id === id);
    if (id && !known && typeof window !== "undefined") { window.location.href = "/players/" + encodeURIComponent(id); return; }
    setProfileId(id); setProfileYear(year ?? "all");
  };
  const [groupSheet, setGroupSheet] = useState(false);
  // The content fades up on a tab change or a Back (ui/Motion.tsx); the
  // header stays put.
  // On a wide laptop a profile opened from the Table sits beside it rather
  // than over it (the foot of globals.css), so the table stays where it was
  // and must not fade in again each time a different player is picked.
  const besideTable = tab === "ladder" && !!profileId;
  const besideNow = besideTable && typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches;
  const screenRef = useScreenIn<HTMLDivElement>(tab + "|" + (besideNow ? "beside" : profileId ?? "") + "|" + tableMode);

  // Doubles. One load for the whole app; see useDoubles. With the flag off it
  // fetches nothing and every branch below collapses to what was there
  // before, which is how "singles must not change" is enforced rather than
  // promised: there is no doubles code on the singles path to go wrong.
  const doubles = useDoubles(leagueId, !!doublesEnabled);
  // Competitions need doubles on AND their own flag. Off, this loads nothing.
  // Competitions have their own flag, and cover singles as well as doubles.
  const comps = useCompetitions(leagueId, !!competitionsEnabled);
  // The singles ladder is a competition too (format "ladder", core/ladder.ts)
  // but it has its own card above the list, so the list leaves it out.
  const singlesComps = comps.competitions.filter((c) => c.kind === "singles" && c.format !== "ladder");
  const ladderComp = comps.competitions.find((c) => c.kind === "singles" && c.format === "ladder" && c.status === "running") || null;
  const doublesComps = comps.competitions.filter((c) => c.kind === "doubles");
  // Requests from players to change their level (brief item 2): for
  // organisers, the queue to decide; for a player, their own. Null until
  // loaded, or when schema_levels_organisers.sql has not run.
  const [levelRequests, setLevelRequests] = useState<LevelRequest[] | null>(null);
  useEffect(() => {
    let alive = true;
    setLevelRequests(null);
    if (!gid || isFriendlyLeague(gid) || gid === DEV_LEAGUE_ID) return;
    loadLevelRequests(gid).then((r) => { if (alive) setLevelRequests(r); }).catch(() => {});
    return () => { alive = false; };
  }, [gid]);
  // The club's seasons: the seasons table once schema_seasons.sql has run,
  // the old one in the settings blob until then (useSeasons says which).
  // Not for the dev league or Friendlies, which have no table rows to read.
  const seasonsState = useSeasons(
    gid,
    (groups.find((g) => g.id === gid) as any)?.season,
    !!gid && gid !== DEV_LEAGUE_ID && !isFriendlyLeague(gid),
  );
  // "Start a competition" in Run your league opens the doubles create form.
  const [compCreateSignal, setCompCreateSignal] = useState(0);
  const [singlesCreateSignal, setSinglesCreateSignal] = useState(0);
  // "Create a division" from the Table: the competition form, named and
  // titled for a division, and back to the Divisions table once it is made.
  const [divisionPreset, setDivisionPreset] = useState<{ title: string; name: string } | null>(null);
  const divisionMade = useRef(false);
  const [planningNext, setPlanningNext] = useState(false);
  // The doubles result open for viewing or correcting, if any.
  const [editDoublesId, setEditDoublesId] = useState<string | null>(null);
  // Club night mixer (doubles Fixtures): open, and the court being logged.
  const [mixerOpen, setMixerOpen] = useState(false);
  // Clubhouse TV (board/ClubBoard.tsx).
  const [boardOpen, setBoardOpen] = useState(false);
  const [mixerLog, setMixerLog] = useState<{ court: MixerCourt; done: (saved: boolean) => void } | null>(null);
  // A + result between two players who still owe each other a competition
  // game waits here until they say whether it was one (core/leagueGame.ts).
  const [leagueAsk, setLeagueAsk] = useState<null | { match: any; options: Array<{ tie: any; left: number }> }>(null);
  // Which sport the Table, Profile and the entry screen are showing. Not
  // persisted: unlike the theme or the season toggle, this is a thing you
  // flick between within a visit, and remembering it means opening the Table
  // to doubles because of something you did last week.
  const [sport, setSport] = useState<"singles" | "doubles">("singles");
  // Anything that turns doubles UI on has to pass BOTH: the league allows it
  // and the person chose it. Two separate conditions, never conflated.
  const showDoubles = !!doublesEnabled && sport === "doubles";
  // A scanned coach sheet (lib/compLink.ts): once the club's competitions
  // arrive, go to Fixtures on the right side; Competitions opens it there.
  // Not while the club is still loading: loading it ends by putting the tab
  // back to Home, which is how a scan once landed on Home (Sam, 2026-10-30).
  useEffect(() => {
    if (loading) return;
    const want = peekPendingComp();
    const c = want ? comps.competitions.find((x) => x.id === want) : null;
    if (!c) return;
    setSport(c.kind === "doubles" ? "doubles" : "singles");
    setTab("fixtures");
  }, [comps.competitions, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  // And if it never turns up — another club's sheet, or a competition since
  // deleted — say so once rather than leaving them on Home wondering.
  useEffect(() => {
    if (loading || !peekPendingComp()) return;
    const t = setTimeout(() => {
      if (!peekPendingComp()) return;
      clearPendingComp();
      flash("Couldn't find that competition in this club");
    }, 8000);
    return () => clearTimeout(t);
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps
  // The Table tab's Divisions view: every running league-format competition
  // of the kind on screen. With none, the view falls back to Standings.
  const divisionComps = (competitionsEnabled && !comps.unavailable ? comps.competitions : [])
    .filter((c) => c.kind === (showDoubles ? "doubles" : "singles") && c.format === "league" && c.status === "running");
  // Organisers always see the Divisions tab, so they can find where divisions
  // go before there are any (Sam: "can't see it"); members only once one runs.
  const divisionsTab = divisionComps.length > 0 || (leagueRole === "owner" || leagueRole === "editor") && !!competitionsEnabled && !comps.unavailable;
  const tableView = tableMode === "divisions" && !divisionsTab ? "standings" : tableMode;
  // "Create a division" / "Add a division": the competition form, titled and
  // named for the next division, then back to this table.
  const startDivision = () => {
    divisionMade.current = false;
    setDivisionPreset({ title: "New division", name: "Division " + (divisionComps.length + 1) });
    setTab("fixtures");
    if (showDoubles) setCompCreateSignal((n) => n + 1); else setSinglesCreateSignal((n) => n + 1);
  };
  // Standby view: the Table tab shows the people you've played instead of a
  // league. The league still loads underneath — this changes what's shown,
  // not what's fetched.
  const [personal, setPersonal] = useState(false);
  // Who to open a conversation with when arriving from a profile's Message
  // button. Cleared as soon as Messages has used it, so going back to the
  // screen later doesn't reopen the same thread.
  const [msgWith, setMsgWith] = useState<string | null>(null);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [onboarded, setOnboarded] = useState(true);
  const [toast, setToast] = useState("");
  const [claimUI, setClaimUI] = useState<{ candidate: any; others: any[]; authId: string; nameToUse: string; data: LeagueData; cur: any; gs: any[]; st: any } | null>(null);
  const [declinedCandidate, setDeclinedCandidate] = useState(false);
  const [isClubAdmin, setIsClubAdmin] = useState(false);
  const [myAuthId, setMyAuthId] = useState<string | null>(null);
  // The club sheet's "4th · 1463 · 5 days ago" lines, read when it opens.
  const [clubSummaries, setClubSummaries] = useState<ClubSummary[]>([]);
  useEffect(() => {
    if (!groupSheet || !clubs?.length || !myAuthId) return;
    let alive = true;
    myClubSummaries(clubs, myAuthId).then((x) => { if (alive) setClubSummaries(x); }).catch(() => {});
    return () => { alive = false; };
  }, [groupSheet, clubs, myAuthId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Friendlies need one migration that may not have been run yet. Saying so
  // beats the generic "couldn't load" screen, which points nowhere.
  const [friendlyUnavailable, setFriendlyUnavailable] = useState(false);
  // Where you stand everywhere else: across Rally, and in your other leagues.
  // Loaded after the first paint rather than during boot — one is an RPC and
  // the rest are a full league load each, and the league you actually opened
  // should not wait behind any of it.
  const [otherStandings, setOtherStandings] = useState<Standing[]>([]);
  // Where /players/[id] sends you back to. Both carry an account id, because
  // that is the only identity a page outside a league has to work with.
  // An account outside this club, shown over the app (PublicProfile).
  const [publicProfileId, setPublicProfileId] = useState<string | null>(null);
  const [pendingIntent, setPendingIntent] = useState<{ kind: "message" | "challenge" | "profile"; authId: string } | null>(null);
  // Who the booking form should open with already chosen.
  const [challengeWith, setChallengeWith] = useState<string | null>(null);
  const [challengeSheet, setChallengeSheet] = useState<string | null>(null);
  // Find a player opens over the app (zIndex 119, under a profile at 120),
  // so Back from a profile it opened returns to the results.
  const [searchOpen, setSearchOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);

  // Acting on where the profile page sent us, once the league is loaded.
  //
  // Message needs only an account id and so always works. Challenge needs a
  // player row in a league we share, because a fixture belongs to a league —
  // if we share none, there is nothing to book yet and saying so is better
  // than opening an empty picker. That gap is the Friendly work, which is
  // recorded in the report rather than faked here.
  useEffect(() => {
    if (!pendingIntent || loading) return;
    // Either shape. Search hands over an account id; anything already
    // holding a league row hands over that. Accepting both means a link to
    // somebody's profile works from wherever it was written, which is the
    // same tolerance /players/[id] already has.
    const target = (gdata.players || []).find((p) => p.auth_id === pendingIntent.authId)
      || (gdata.players || []).find((p) => p.id === pendingIntent.authId);
    if (pendingIntent.kind === "profile") {
      // The real profile, the one with rivalries, best wins and a head to
      // head — not a summary. It only exists where the league data behind it
      // is loaded, which is here. Somebody in no league of mine has no such
      // profile to show, so they get the public page instead.
      if (target) { setProfileId(target.id); setProfileYear("all"); }
      // The public page is keyed on an ACCOUNT, so only send an account to
      // it. Search can now hand over a league player row — a short app id,
      // never a uuid — for somebody with no account at all, and forwarding
      // one of those to /players/ would open a page that can only say it
      // found nobody. Since search only ever returns people from leagues we
      // are in, landing here means they are in a DIFFERENT one of ours.
      else if (!IS_UUID.test(pendingIntent.authId)) {
        flash("They're in another of your clubs — switch to it to see their profile.");
      }
      // Somebody outside this club: their public profile, opened over the app
      // rather than by loading /players/ (a full page load, which flashed
      // the start page first — Sam, 2026-10-24).
      else setPublicProfileId(pendingIntent.authId);
    } else if (pendingIntent.kind === "message") {
      setMsgWith(pendingIntent.authId);
      setTab("messages");
    } else if (target) {
      setChallengeWith(target.id);
      setTab("fixtures");
    } else {
      flash("You'll need a club in common before you can book a match.");
    }
    setPendingIntent(null);
  }, [pendingIntent, loading, gdata.players]);

  // Profile links inside the app open in place (lib/openProfile.ts) rather
  // than reloading the page through ?profile=.
  useEffect(() => {
    setProfileOpener((id) => { setPendingIntent({ kind: "profile", authId: id }); });
    return () => setProfileOpener(null);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      const message = url.searchParams.get("message");
      const challenge = url.searchParams.get("challenge");
      const profile = url.searchParams.get("profile");
      if (!message && !challenge && !profile) return;
      setPendingIntent(
        profile ? { kind: "profile", authId: profile }
          : message ? { kind: "message", authId: message }
          : { kind: "challenge", authId: challenge as string },
      );
      // Out of the address bar, so a reload doesn't re-run it.
      url.searchParams.delete("message");
      url.searchParams.delete("challenge");
      url.searchParams.delete("profile");
      window.history.replaceState({}, "", url.toString());
    } catch { /* a malformed url is not worth a crash */ }
  }, []);

  // Two prompts that both want the top of Home. They are queued rather than
  // stacked: arriving to three cards asking for something is worse than
  // arriving to one, and neither is urgent.
  const WHATS_NEW_KEY = "whatsNew.seen";
  const [newsSeen, setNewsSeen] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    storage.get(WHATS_NEW_KEY)
      .then((r) => { if (live) setNewsSeen(r?.value ?? null); })
      .catch(() => { if (live) setNewsSeen(RELEASE); });
    return () => { live = false; };
  }, []);
  const closeWhatsNew = () => {
    setNewsSeen(RELEASE);
    storage.set(WHATS_NEW_KEY, RELEASE).catch((e) => console.error("Couldn't remember what's new", e));
  };

  const LEVEL_RECHECK_KEY = "levelRecheck.v6";
  const [levelAsked, setLevelAsked] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    storage.get(LEVEL_RECHECK_KEY)
      .then((r) => { if (live) setLevelAsked(!!r?.value); })
      // A failed read must not look like "never asked" — that is how somebody
      // gets the same card every time the network hiccups.
      .catch(() => { if (live) setLevelAsked(true); });
    return () => { live = false; };
  }, []);

  const closeLevelRecheck = () => {
    setLevelAsked(true);
    storage.set(LEVEL_RECHECK_KEY, String(Date.now())).catch((e) => console.error("Couldn't remember the level prompt", e));
  };

  // The first-time tour (home/FirstTour.tsx). Once per person, in
  // user_storage like the level prompt, and for the same reason a failed read
  // counts as seen: a tour that reappears on every network hiccup is worse
  // than one somebody missed, and Help offers it again either way.
  const TOUR_KEY = "tour.v1";
  const [tourSeen, setTourSeen] = useState<boolean | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  useEffect(() => {
    let live = true;
    storage.get(TOUR_KEY)
      .then((r) => { if (live) setTourSeen(!!r?.value); })
      .catch(() => { if (live) setTourSeen(true); });
    return () => { live = false; };
  }, []);
  const closeTour = () => {
    setTourOpen(false);
    setTourSeen(true);
    storage.set(TOUR_KEY, String(Date.now())).catch((e) => console.error("Couldn't remember the tour", e));
  };


  useEffect(() => {
    listMyAdminClubs().then((cs) => setIsClubAdmin(cs.length > 0)).catch(() => {});
  }, []);

  const finishBoot = async (data: LeagueData, cur: any, gs: any[], st: any) => {
    const nextGroup = { ...gs[0], ownerId: (st?.ownerId || data.me || null) };
    setGroups([nextGroup]); setGid(cur); setGdata(data);
    setRankingMode(st?.rankingMode || "overall");
    setOnboarded(st ? (st.onboarded ?? false) : false);
    setLoading(false);
  };

  const resolveClaim = async (chosenPlayer: any | null) => {
    if (!claimUI) return;
    const { authId, nameToUse, data, cur, gs, st } = claimUI;
    let next: LeagueData;
    if (chosenPlayer) {
      // Explicit, user-picked claim — never inferred from a name match alone.
      const patch = { auth_id: authId, claimedAt: Date.now() };
      next = { ...data, players: (data.players || []).map((p) => p.id === chosenPlayer.id ? { ...p, ...patch } : p), me: chosenPlayer.id };
      try { await updatePlayerRow(chosenPlayer.id, { ...chosenPlayer, ...patch }); } catch (e) { console.error("Failed to persist claim", e); }
    } else {
      const init = { id: uid(), name: nameToUse || "player", level: null, avatar: null, auth_id: authId };
      next = { ...data, players: [...(data.players || []), init], me: init.id };
      try {
        if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('__dev_auto') === '1') {
          window.localStorage.setItem('rally:diag_seed', JSON.stringify({ init, league: cur }));
        }
      } catch {}
      try { await insertPlayerRow(cur, init); } catch (e) { console.error("Failed to persist new player", e); }
    }
    setClaimUI(null);
    setDeclinedCandidate(false);
    setLoading(true);
    await finishBoot(next, cur, gs, st);
  };

  const boot = async () => {
     setLoading(true);
     setLoadError(false);
     try {
      // The dev league runs entirely offline, on the seed data.
      //
      // ?__dev_auto=1 mounts a league whose id is "g_debug", which is not a
      // uuid, so fetchLeagueData has always failed on it and the app has
      // always sat on "Loading…" forever. The shortcut could never show the
      // app it exists to show.
      //
      // That is not a small thing. A crash shipped today that no typecheck,
      // build or component preview could have caught, because it only
      // happened on the transition from loading to loaded — the one
      // transition nobody could reach locally. Being able to open the real
      // app with realistic data is the check that was missing.
      //
      // Guarded the same way the shortcut itself is: never in production, so
      // it cannot become a way past the login.
      if (leagueId === DEV_LEAGUE_ID) {
        if (process.env.NODE_ENV === "production") { setLoadError(true); setLoading(false); return; }
        const seeded = SEED_GROUP_DATA[DEV_SEED_KEY];
        setGroups([{ id: leagueId, name: "Dev League" }]);
        setGid(leagueId);
        setGdata({ players: seeded.players, matches: seeded.matches, fixtures: [], posts: [], me: seeded.players[0]?.id ?? null });
        setOnboarded(true);
        setLoading(false);
        return;
      }

      // Friendlies. fetchLeagueData already knows to ask for league-less
      // rows, so the only extra work is making sure YOU have a row — a match
      // names two players.id, and somebody who has never joined a league has
      // never had one.
      if (isFriendlyLeague(leagueId)) {
        const { data: userData } = await supabase!.auth.getUser();
        const authId = (userData as any)?.user?.id ?? null;
        // The league path sets this further down, and this branch returns
        // before it ever reaches it — so in Friendlies it stayed null, and
        // everything downstream asking "which account is this" got the wrong
        // answer: the Global table could not find your row to mark, and a
        // profile could not tell yours from somebody else’s.
        setMyAuthId(authId);
        let data = await fetchLeagueData(leagueId);
        let mine = authId ? data.players.find((p: any) => p.auth_id === authId) : null;
        if (authId && !mine) {
          // Created once, on first use, rather than at sign-up: most people
          // never need one, and a row nobody asked for is a row somebody has
          // to explain later.
          mine = { id: uid(), name: displayName || "Me", auth_id: authId, created_by: authId } as any;
          try {
            await insertPlayerRow(leagueId, mine);
            data = await fetchLeagueData(leagueId);
          } catch (e) {
            // players.league_id is still `not null` until
            // schema_friendly_players.sql has been run, so this is the
            // expected failure rather than a broken app — and the generic
            // error screen would send somebody hunting for the wrong thing.
            console.error("Couldn't create your friendly player row", e);
            setFriendlyUnavailable(true); setLoading(false); return;
          }
          mine = data.players.find((p: any) => p.auth_id === authId) || mine;
        }
        setGroups([{ id: leagueId, name: "Friendlies" }]);
        setGid(leagueId);
        setGdata({ ...data, me: mine?.id ?? null });
        setOnboarded(true);
        setLoading(false);
        return;
      }

      // One real league, from Supabase. No demo data — a new league starts empty.
      const cur = leagueId;
      const gs = [{ id: leagueId, name: leagueName || "Club", ownerId: null }];
      let st: any = null;
      try { const r = await storage.get("settings_" + leagueId, true); st = r ? JSON.parse(r.value) : null; } catch {}

      // A thrown error here means the load failed (timeout, network, RLS) —
      // that must never be treated the same as "this league has no data
      // yet." Bail out without touching storage rather than falling through
      // to the fresh-league path below and writing empty state over
      // whatever's actually there.
      let data: LeagueData;
      try {
        const fetched = await fetchLeagueData(cur);
        data = { ...fetched, me: null };
      } catch (e) {
        console.error("Failed to load club data — refusing to seed a fresh club over it.", e);
        setLoadError(true);
        setLoading(false);
        return;
      }

      // Link the signed-in account to a player using the Supabase auth user id
      // (stored as `auth_id`). Never by name alone: a name match only ever
      // becomes a *suggestion* the person explicitly confirms or rejects.
      let nameToUse = displayName;
      let authId: string | null = null;
      if (typeof window !== 'undefined' && supabase) {
        try {
          const { data: userData } = await supabase.auth.getUser();
          const u = (userData as any)?.user;
          authId = u?.id || null;
          nameToUse = nameToUse || (u?.user_metadata?.full_name) || (u?.email?.split("@")[0]) || nameToUse;
        } catch {}
      }
      setMyAuthId(authId);

      const alreadyLinked = authId ? (data.players || []).find((p) => p.auth_id === authId) : null;
      if (alreadyLinked) {
        data.me = alreadyLinked.id;
        await finishBoot(data, cur, gs, st);
        return;
      }

      // A deleted account's row is never offered: its results are somebody's
      // history, and claiming it would hand them to a stranger.
      const unclaimed = authId ? (data.players || []).filter((p) => !p.auth_id && !isFormerPlayer(p)) : [];
      if (authId && unclaimed.length > 0) {
        const candidate = nameToUse ? unclaimed.find((p) => normalizePlayerName(p.name || "") === normalizePlayerName(nameToUse)) || null : null;
        setClaimUI({ candidate, others: unclaimed, authId, nameToUse: nameToUse || "player", data, cur, gs, st });
        setLoading(false);
        return;
      }

      // No auth id, no players at all, or no unclaimed players to offer — start fresh.
      const init = { id: uid(), name: nameToUse || "player", level: null, avatar: null, auth_id: authId };
      data.players = [...(data.players || []), init];
      data.me = init.id;
      try { await insertPlayerRow(cur, init); } catch (e) { console.error("Failed to persist new player", e); }
      try {
        if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('__dev_auto') === '1') {
          window.localStorage.setItem('rally:diag_seed', JSON.stringify({ init, league: cur }));
        }
      } catch {}
      await finishBoot(data, cur, gs, st);
     } catch (e) {
      console.error(e);
      setLoading(false);
     }
  };

  useEffect(() => { boot(); /* eslint-disable-next-line */ }, []);

  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2200); };
  const persistSettings = async (extra) => { try { await storage.set("settings_" + gid, JSON.stringify({ currentGroupId: gid, rankingMode, onboarded, ...extra }), true); } catch {} };
  const saveGroups = async (n) => { setGroups(n); try { await storage.set("groups_" + gid, JSON.stringify(n), true); } catch { flash("Couldn't save"); } };
  // Every mutation funnels through here. gdata is updated immediately for a
  // responsive UI, then only the players/matches/fixtures/posts that
  // actually differ from what we had a moment ago are synced to their
  // tables — never a full-blob rewrite, so one bad save can only ever touch
  // the rows it actually changed.
  //
  // A failed save used to leave the screen showing a change the database
  // never took. Worse, the next save diffed against that already-updated
  // state, so the lost change wasn't in the diff and could never be written
  // again — the two drifted apart permanently and silently, and the only
  // clue was one "Couldn't save" you may well have missed.
  //
  // Now a failure re-reads the league and shows what actually saved. Not the
  // pre-save state: these four syncs run together and some can land while
  // others fail, so the previous state is just as much a lie as the new one.
  // The only honest thing to put on screen is what the database really holds.
  // If even the re-read fails we fall back to the pre-save state, since that
  // is at least a view that once existed.
  const saveData = async (n: LeagueData): Promise<boolean> => {
    const prev = gdata;
    setGdata(n);
    if (!gid) return true;
    try {
      // Ordered, because three of these four reference each other.
      //
      // They used to go out together. That is faster and it is wrong in two
      // ways that both produce a half-saved league:
      //
      // A match points at two players. Create a new opponent in the picker
      // and log a result against them in the same breath — which is exactly
      // what the picker is for — and the match could reach the database
      // before the player it names.
      //
      // A resolved fixture points at the match that resolved it. If the
      // match insert fails and the fixture update does not, the fixture is
      // marked played with nothing behind it, and Fixtures now hides played
      // ones, so the evidence disappears too.
      //
      // Awaiting each in turn means a failure stops the ones that depend on
      // it, so a refused save leaves less behind. It is not a transaction —
      // only Postgres can give us that — but it turns "half saved in an
      // arbitrary order" into "saved up to the point it failed".
      //
      // Posts reference nothing and nothing references them, so they still
      // go in parallel and cost no extra time.
      await Promise.all([
        syncPosts(gid, prev.posts || [], n.posts || []),
        (async () => {
          await syncPlayers(gid, prev.players, n.players);
          await syncMatches(gid, prev.matches, n.matches);
          await syncFixtures(gid, prev.fixtures || [], n.fixtures || []);
        })(),
      ]);
      return true;
    } catch (e: any) {
      console.error(e);
      try {
        const fresh = await fetchLeagueData(gid);
        setGdata({ ...fresh, me: n.me ?? prev.me });
        // A refusal knows why it was refused; say that rather than the
        // generic line, which leaves you with nothing to do about it.
        flash(e?.userFacing ? e.message : "Couldn't save — showing what's actually saved");
      } catch (reloadError) {
        console.error(reloadError);
        setGdata(prev);
        flash("Couldn't save — your change was undone");
      }
      return false;
    }
  };

  // The TV board re-reads the club every minute. Read-only: it never writes,
  // so a failed read just leaves the last good picture up.
  const boardRefresh = useCallback(async () => {
    if (!gid) return;
    try {
      const fresh = await fetchLeagueData(gid);
      setGdata((prev: any) => ({ ...fresh, me: prev.me }));
      if (doublesEnabled) void doubles.reload?.();
    } catch {}
  }, [gid, doublesEnabled]); // eslint-disable-line react-hooks/exhaustive-deps
  const setPlayers = (np) => saveData({ ...gdata, players: np });
  // A league-less shell needs an owner, and this is the only place one is
  // made. RLS lets you edit or delete a friendly player row only when it is
  // yours (auth_id) or you made it (created_by), and nothing outside the boot
  // path was stamping created_by — so a mate you added in Friendlies was a
  // row you could never rename, level or remove. Silently, too: an UPDATE that
  // RLS refuses matches no rows and reports success, so the change sat on
  // screen and was gone on the next load. Untouched on a league row, where
  // null still means "belongs to a league" and the league policies govern it.
  const addPlayer = (p) =>
    setPlayers([...players, isFriendlyLeague(gid) && myAuthId && !p.created_by ? { ...p, created_by: myAuthId } : p]);
  const setMatches = (nm) => saveData({ ...gdata, matches: nm });
  const setMe = (mid) => {
    if (!mid || mid !== gdata.me) {
      flash("Your account stays linked to one player profile.");
      return;
    }
    saveData({ ...gdata, me: mid });
  };
  const editMatch = (id, patch) => saveData({ ...gdata, matches: gdata.matches.map((m) => m.id === id ? { ...m, ...patch } : m) });
  // Editing a match you played: if the opponent has a real account, the change
  // is only a proposal until they agree it — never a unilateral rewrite of
  // their record. A shell opponent has nobody who could agree, so it applies
  // straight away, same as logging a new result against one.
  const proposeEdit = (id, patch) => {
    const m = gdata.matches.find((x) => x.id === id);
    if (!m) return;
    const actingId = players.some((p) => p.id === gdata.me) ? gdata.me : null;
    const oppId = actingId ? (m.p1 === actingId ? m.p2 : m.p2 === actingId ? m.p1 : null) : null;
    const opp = oppId ? players.find((p) => p.id === oppId) : null;
    if (opp && opp.auth_id) {
      saveData({ ...gdata, matches: gdata.matches.map((x) => x.id === id ? { ...x, pendingEdit: { ...patch, proposedBy: actingId, proposedAt: Date.now() } } : x) });
      flash("Change sent — waiting for them to agree");
    } else {
      editMatch(id, patch);
      flash("Updated");
    }
  };
  const approveEdit = (id) => saveData({ ...gdata, matches: gdata.matches.map((m) => { if (m.id !== id || !m.pendingEdit) return m; const { proposedBy, proposedAt, ...patch } = m.pendingEdit; return { ...m, ...patch, pendingEdit: null }; }) });
  const rejectEdit = (id) => saveData({ ...gdata, matches: gdata.matches.map((m) => m.id === id ? { ...m, pendingEdit: null } : m) });
  const deleteBetween = (a, b, year?: number) => saveData({ ...gdata, matches: gdata.matches.filter((m) => { const between = (m.p1 === a && m.p2 === b) || (m.p1 === b && m.p2 === a); if (!between) return true; if (year == null) return false; return new Date(m.date).getFullYear() !== year; }) });
  // The actual removal — used for the shell-opponent instant path below, for
  // the other participant agreeing, for the 24h timeout sweep, and (via
  // History's "Undo") for league staff correcting a match outright.
  const deleteMatch = (id) => saveData({ ...gdata, matches: gdata.matches.filter((m) => m.id !== id) });
  // Deleting a match you played: same shape as proposeEdit above — a real
  // opponent has to agree (or 24h has to pass) before it actually goes,
  // never a unilateral removal of a match that's on their record too.
  const proposeDelete = (id) => {
    const m = gdata.matches.find((x) => x.id === id);
    if (!m) return;
    const actingId = players.some((p) => p.id === gdata.me) ? gdata.me : null;
    const oppId = actingId ? (m.p1 === actingId ? m.p2 : m.p2 === actingId ? m.p1 : null) : null;
    const opp = oppId ? players.find((p) => p.id === oppId) : null;
    // A legacy result is the club's record: an organiser takes it down at once.
    if (isLegacy(m) && canManageMatches) { deleteMatch(id); flash("Deleted"); return; }
    if (opp && opp.auth_id) {
      saveData({ ...gdata, matches: gdata.matches.map((x) => x.id === id ? { ...x, deleteRequestedBy: actingId, deleteRequestedAt: Date.now() } : x) });
      flash("Delete requested — waiting for them to agree");
    } else {
      deleteMatch(id);
      flash("Deleted");
    }
  };
  const agreeDelete = (id) => deleteMatch(id);
  /**
   * An organiser's correction (Sam, 2026-10-30): owners and editors can change
   * or remove ANY result in their club, accounts or not, with no agreement
   * step — and every one is logged first (lib/matchEdits.ts) and both
   * players are told. The log is written before the change; if it can't be,
   * nothing changes. A competition tie the result settled follows it: an
   * edit re-settles it, a removal reopens it.
   */
  const adminCorrect = async (id: string, patch: any | null) => {
    const m = gdata.matches.find((x) => x.id === id);
    if (!m || !canManageMatches) return;
    const next = patch ? { ...m, ...patch, pendingEdit: null, deleteRequestedBy: null, deleteRequestedAt: null } : null;
    let editId: string;
    try {
      editId = await logMatchEdit(leagueId, m, patch ? "edit" : "delete", next ? snapshotOf(next) : null);
    } catch (e: any) {
      flash(e?.message || "Couldn't record the change, so nothing was changed.");
      return;
    }
    const ok = await saveData({
      ...gdata,
      matches: next ? gdata.matches.map((x) => (x.id === id ? next : x)) : gdata.matches.filter((x) => x.id !== id),
      fixtures: (gdata.fixtures || []).map((f) => (f.matchId !== id ? f : next ? { ...settleTie(f, next), booked: f.booked ?? null } : { ...f, done: false, winner: undefined, matchId: undefined })),
    });
    if (ok !== false) {
      flash(next ? "Corrected — both players have been told" : "Removed — both players have been told");
      void notifyMatchEdit(editId);
    }
  };
  const cancelDeleteRequest = (id) => saveData({ ...gdata, matches: gdata.matches.map((m) => m.id === id ? { ...m, deleteRequestedBy: null, deleteRequestedAt: null } : m) });
  const setMode = (m) => { setRankingMode(m); persistSettings({ rankingMode: m }); };
  const fixtures = gdata.fixtures || [];
  const generateFixtures = (rounds = 1) => {
    // Players marked not currently playing are left out: a fixture against
    // somebody who is not playing is one nobody will ever fill in, and the
    // screen that offers this says "every pair of the active players".
    const ps = gdata.players.filter((p) => !p.inactive); const fx: Array<{ id: string; p1: string; p2: string; done: boolean }> = [];
    for (let r = 0; r < rounds; r++) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) fx.push({ id: uid(), p1: ps[i].id, p2: ps[j].id, done: false });
    // Competition ties are kept: "everyone plays everyone" replaces the
    // league's own list, never a competition's draw.
    saveData({ ...gdata, fixtures: [...(gdata.fixtures || []).filter((f) => f.competitionId), ...fx] });
    flash(fx.length + " fixtures created");
  };
  const clearFixtures = () => saveData({ ...gdata, fixtures: (gdata.fixtures || []).filter((f) => f.competitionId) });

  // --- competitions, both kinds -------------------------------------------
  // "Club Champs · Semi-finals" on any fixture that belongs to one, and no
  // Draw button on a knockout tie — the same two rules on singles and doubles.
  const compLabelFor = (f: any): string | null => {
    const c = f?.competitionId ? comps.competitions.find((x) => x.id === f.competitionId) : null;
    return c ? competitionLabel(c, comps.pairs.filter((p) => p.competitionId === c.id).length, f.round ?? null) : null;
  };
  const compNoDraw = (f: any): boolean =>
    !!f?.competitionId && comps.competitions.find((x) => x.id === f.competitionId)?.format === "knockout";
  /**
   * Singles ties are ordinary singles fixtures, so they go through the
   * league's own save like every other booking. A tie is two ENTRIES, and a
   * singles entry is one player, so the fixture's p1/p2 are the entries' p1.
   */
  const addSinglesTies = (competitionId: string, ties: Tie[], entries: Array<{ id: string; p1: string }>) => {
    const p1Of = new Map(entries.map((e) => [e.id, e.p1]));
    const fresh = ties.map((t) => ({ id: uid(), p1: p1Of.get(t.pairA), p2: p1Of.get(t.pairB), done: false, booked: null, competitionId, round: t.round, ...(t.playBy ? { playBy: t.playBy } : {}) }));
    return saveData({ ...gdata, fixtures: [...(gdata.fixtures || []), ...fresh] });
  };
  /**
   * Play-by days for a competition's ties, if it belongs to a season with an
   * end date: its rounds spread evenly from the later of the season's start
   * and the day the competition was made, to the season's last day. A
   * knockout's later rounds use the same spread, so its final is still due on
   * the last day however late the earlier rounds ran.
   */
  const withSeasonDeadlines = (c: { format: any; legs: number; seasonId?: string | null; createdAt?: number }, entryCount: number) => (ties: Tie[]): Tie[] => {
    const s = seasonsState.seasons.find((x) => x.id === c.seasonId && x.endsOn);
    if (!s || !s.endsOn) return ties;
    const made = londonDay(c.createdAt ?? Date.now());
    const from = dayNumber(made) > dayNumber(s.startsOn) ? made : s.startsOn;
    return withDeadlines(ties, totalRounds(c.format, entryCount, c.legs), from, s.endsOn);
  };
  /** A singles tie's deadline or an organiser's walkover/void, through the league save. */
  const setSinglesTie = async (tieId: string, patch: { playBy?: string | null; outcome?: string | null }) => {
    const ok = await saveData({ ...gdata, fixtures: (gdata.fixtures || []).map((f: any) => (f.id === tieId ? { ...f, ...patch } : f)) });
    if (ok === false) throw new Error("That change was refused — only an organiser can do it.");
  };
  /** "· play by 1 Dec 2026" on a competition tie that has one. */
  const playByNote = (f: any) => (f?.playBy ? " · play by " + formatMatchDate(londonDayStart(f.playBy)) : "");
  const posts = gdata.posts || [];
  const addPost = (text, isAnnouncement) => saveData({ ...gdata, posts: [...(gdata.posts || []), { id: uid(), by: gdata.me, text, date: Date.now(), isAnnouncement: !!isAnnouncement }] });
  const removePost = (id) => saveData({ ...gdata, posts: (gdata.posts || []).filter((x) => x.id !== id) });
  const addFixture = async (p1, p2, booked: string | null = null, mins?: number, venue?: any) => {
    const id = uid();
    const ok = await saveData({ ...gdata, fixtures: [...(gdata.fixtures || []), { id, p1, p2, done: false, booked, ...(mins ? { durationMinutes: mins } : {}), ...(venue ? { venue } : {}) }] });
    // A new match with a time on it is a challenge: "Sam has challenged you".
    if (ok !== false && booked && !isFriendlyLeague(gid)) void notifyFixture("challenge", id);
    return ok;
  };
  /**
   * Call off an arranged match, and say so.
   *
   * Telling them was the part I left out, on the grounds that it needed a
   * soft cancel and a migration: the row is deleted, so there is nothing
   * left for the notification builder to read. The reasoning was sound and
   * the conclusion was wrong — the message does not have to be derived from
   * the row. It can just be sent, now, while we still know what was
   * cancelled. The nudge already works exactly this way.
   *
   * Only somebody with an account gets told, because a shell player has
   * nowhere to be told. And the cancellation stands whether or not the
   * message gets through: being unable to tell them is not a reason to keep
   * a match in the diary that nobody is turning up to.
   */
  const removeFixture = async (id) => {
    const fx = (gdata.fixtures || []).find((f) => f.id === id);
    const ok = await saveData({ ...gdata, fixtures: (gdata.fixtures || []).filter((f) => f.id !== id) });
    if (!ok || !fx) return ok;

    const otherId = fx.p1 === meId ? fx.p2 : fx.p2 === meId ? fx.p1 : null;
    const other = otherId ? gdata.players.find((p) => p.id === otherId) : null;
    if (!other?.auth_id) return ok;

    const me = gdata.players.find((p) => p.id === meId);
    const mine = me ? fullNameOf(me) : "Someone";
    const when = fx.booked ? formatMatchDateTime(fx.booked) : null;
    try {
      const threadId = await startThread(other.auth_id);
      await sendMessage(threadId, systemMessage.cancelled(mine, when), null, "system");
    } catch (e) {
      console.error("Cancelled the match but couldn't tell them", e);
      flash("Match cancelled — couldn't message " + fullNameOf(other));
    }
    return ok;
  };
  /**
   * Call off a doubles booking, and tell the other three — the singles rule
   * above, times three. Only people with an account can be told, and the
   * cancellation stands whether or not the messages get through.
   */
  const cancelDoublesFixture = async (fx) => {
    await doubles.cancel(fx.id);
    const me = gdata.players.find((p) => p.id === meId);
    const mine = me ? fullNameOf(me) : "Someone";
    const when = fx.booked ? formatMatchDateTime(fx.booked) : null;
    const others = [...fx.teamA, ...fx.teamB]
      .filter((id) => id !== meId)
      .map((id) => gdata.players.find((p) => p.id === id))
      .filter((p) => p?.auth_id);
    const missed: string[] = [];
    for (const other of others) {
      try {
        const threadId = await startThread(other.auth_id);
        await sendMessage(threadId, systemMessage.cancelled(mine, when), null, "system");
      } catch (e) {
        console.error("Cancelled the doubles match but couldn't tell them", e);
        missed.push(fullNameOf(other));
      }
    }
    flash(missed.length ? "Match cancelled — couldn't message " + missed.join(", ") : "Match cancelled");
  };
  // `mins` is how long it was booked for. Only written when given, so a
  // database without schema_fixture_duration.sql keeps saving bookings.
  const bookFixture = async (id, when, mins?: number, venue?: any) => {
    const ok = await saveData({ ...gdata, fixtures: (gdata.fixtures || []).map((f) => f.id === id ? { ...f, booked: when || null, ...(mins ? { durationMinutes: mins } : {}), ...(venue !== undefined ? { venue } : {}) } : f) });
    // "Match booked" to the other side (winter item 6), once the save is in.
    if (ok !== false && when && !isFriendlyLeague(gid)) void notifyFixture("booking", id);
    return ok;
  };
  /**
   * Chase a result you logged.
   *
   * The message is how it arrives; matches.nudged_at is what the app
   * remembers. A refusal is worth reading out loud — "already nudged in the
   * last 24 hours" tells you what to do, where a generic failure does not.
   */
  const nudgeMatch = async (matchId: string) => {
    const m = gdata.matches.find((x) => x.id === matchId);
    if (!m) return;
    const otherId = m.p1 === meId ? m.p2 : m.p1;
    const other = gdata.players.find((p) => p.id === otherId);
    if (!other?.auth_id) { flash("They haven't got an account to nudge."); return; }
    const me = gdata.players.find((p) => p.id === meId);
    const mine = me ? fullNameOf(me) : "Someone";
    try {
      await nudgeAboutMatch(matchId, other.auth_id, systemMessage.nudge(mine));
      setGdata({ ...gdata, matches: gdata.matches.map((x) => x.id === matchId ? { ...x, nudgedAt: Date.now() } : x) });
      flash("Nudged " + fullNameOf(other));
    } catch (e: any) {
      console.error("Nudge failed", e);
      flash(e?.message || "Couldn't nudge just now");
    }
  };

  // Log a result's save, with or without a competition tie it settles. With
  // one, the match and the tie go in the same save, as resolveFixture does.
  // tieIds: one per competition the result counts in. Two players in two
  // divisions (Division 1 and Division Everyone) can count one match in both.
  const saveLogged = async (mt: any, tieIds: string[]) => {
    const ids = new Set(tieIds);
    const ties = (gdata.fixtures || []).filter((f) => ids.has(f.id));
    const pendingNote = isUnconfirmedResult(mt) ? " — awaiting opponent's OK" : "";
    if (ties.length) {
      const ok = await saveData({ ...gdata, matches: [mt, ...gdata.matches], fixtures: (gdata.fixtures || []).map((f) => (ids.has(f.id) ? settleTie(f, mt) : f)) });
      const names = ties.map((t) => comps.competitions.find((c) => c.id === t.competitionId)?.name || "league");
      if (ok !== false) flash("Logged in " + names.join(" and ") + pendingNote);
    } else {
      setMatches([mt, ...matches]);
      flash(isShortMatch(mt) ? "Logged as a short match" : isLegacy(mt) ? "Logged as a legacy result" : "Logged" + pendingNote);
    }
    setTab("home");
  };

  const resolveFixture = async (fx, winner, score): Promise<boolean> => {
    if (winner === null) {
      return saveData({ ...gdata, matches: gdata.matches.filter((m) => m.id !== fx.matchId), fixtures: (gdata.fixtures || []).map((f) => f.id === fx.id ? { ...f, done: false, winner: undefined, matchId: undefined } : f) });
    }
    const mid = uid();
    // Dated from the booking when there was one. Entering Saturday's result
    // on Monday should not file it as Monday's match — the rating replays in
    // date order and the level lookup is by date, so the date is not a label.
    const played = fx.booked ? new Date(fx.booked).getTime() : NaN;
    // Whoever isn't me. If they have an account they get to agree first,
    // exactly as they would if this had been logged through Log a result —
    // the two routes should not disagree about whether somebody's word is
    // enough on its own.
    const byId = (id) => gdata.players.find((p) => p.id === id) || null;
    const iAmIn = fx.p1 === meId || fx.p2 === meId;
    // If I played in it, the person who has to agree is the other one. If I
    // did not — league staff filling in somebody else's result — then either
    // of them having an account is reason enough to wait, because neither of
    // them has said a word about it.
    const needsAgreement = iAmIn
      ? isClaimed(byId(fx.p1 === meId ? fx.p2 : fx.p1))
      : (isClaimed(byId(fx.p1)) || isClaimed(byId(fx.p2)));
    // The booking's venue carries over to the result, so "favourite at this
    // venue" fills itself in (lib/venues.ts).
    const match = { id: mid, date: isNaN(played) ? Date.now() : played, p1: fx.p1, p2: fx.p2, winner, score: score || "", status: needsAgreement ? "pending" : "confirmed", reportedBy: gdata.me, loggedAt: Date.now(), ...(fx.venue?.name ? { venue: fx.venue.name } : {}) };
    return saveData({ ...gdata, matches: [...gdata.matches, match], fixtures: (gdata.fixtures || []).map((f) => f.id === fx.id ? { ...f, done: true, winner, matchId: mid, booked: null } : f) });
  };

  // Switching leagues reads the real tables, the same way boot() does.
  //
  // It used to read the legacy `grpc5_<id>` blob in shared_storage — a whole
  // league serialised as JSON, left over from before players and matches were
  // real tables. Nothing has written that blob in a long time, so opening the
  // league picker and tapping your own league replaced live data with a
  // months-old snapshot. Deleted matches came back, and worse: the next save
  // diffed against the snapshot and could write those matches back into the
  // real table. That is how a result Sam deleted kept returning after a
  // re-login. Never read that blob again.
  const switchGroup = async (id) => {
    let data: LeagueData;
    try {
      const fetched = await fetchLeagueData(id);
      data = { ...fetched, me: null };
    } catch (e) {
      // A failed read must never look like an empty league — same rule as
      // boot(). Leave what is on screen rather than seeding over real data
      // we simply could not reach.
      console.error("Failed to load club to switch to — leaving current club in place.", e);
      flash("Couldn't load that club — try again");
      return;
    }
    // Link the account to its player the one permitted way: auth_id, never
    // by name. See §3 of the working notes.
    const linked = myAuthId ? (data.players || []).find((p: any) => p.auth_id === myAuthId) : null;
    data.me = linked ? linked.id : null;
    setGid(id); setGdata(data); setGroupSheet(false); setProfileId(null); setTab("home");
    try { await storage.set("settings_c5", JSON.stringify({ currentGroupId: id, rankingMode, onboarded }), true); } catch {}
  };
  const addGroup = async (name) => {
    const id = "g_" + uid(); const g = { id, name };
    // No legacy blob is written any more: nothing reads it, and leaving the
    // write in place implies it is still a source of truth. See switchGroup.
    await saveGroups([...groups, g]); switchGroup(id);
  };
  const renameGroup = (id, name) => saveGroups(groups.map((g) => g.id === id ? { ...g, name } : g));
  const deleteGroup = async (id) => {
    if (groups.length <= 1) return flash("Keep at least one club");
    const next = groups.filter((g) => g.id !== id);
    await saveGroups(next);
    if (gid === id) switchGroup(next[0].id);
  };

  const players = gdata.players, matches = gdata.matches;
  const { elo, wdl, form, deltas, ratingBefore } = useMemo(() => computeStats(players, matches), [players, matches]);
  // First names alone collide often enough (two Sams, two Charlies) that
  // this always includes the surname when there is one.
  const nameOf = (id) => { const p = players.find((p) => p.id === id); return p ? p.name + (p.last ? " " + p.last : "") : "—"; };
  // Places gained since the last snapshot. Only offered when the table is
  // ranked on Official, because that is the ranking the weekly snapshot
  // records — showing Official movement beside an Elo column would be an
  // arrow about a different table.
  const officialRanks = useMemo(() => rankMaps(players, matches, elo, wdl).off, [players, matches, elo, wdl]);
  // Singles Glicko for the division predictions (the Table's rating).
  const glickoAll = useMemo(() => computeGlicko(players, matches), [players, matches]);
  const officialPoints = useMemo(() => computeOfficial(players, matches, wdl), [players, matches, wdl]);
  const movement = useMemo(() => {
    const out: Record<string, number | null> = {};
    for (const id of Object.keys(officialRanks)) {
      const mv = movementFor(id, officialRanks[id], snapshots);
      out[id] = mv ? mv.placesGained : null;
    }
    return out;
  }, [officialRanks, snapshots]);
  // A badge, so it never justifies an error screen — unreadMessageCount
  // already swallows failures and returns 0.
  useEffect(() => {
    let alive = true;
    const tick = () => unreadMessageCount().then((n) => { if (alive) setUnreadMsgs(n); }).catch(() => {});
    tick();
    const timer = setInterval(tick, 30000);
    return () => { alive = false; clearInterval(timer); };
  }, [tab]);

  // Write down where everybody stood, once a week, because rank movement
  // cannot be recovered afterwards: the standings are a full recompute over
  // all history, so a match logged today for a game played in 2019 rewrites
  // last week as well. If nobody records it as it happens, "up 1 place" has
  // nothing to be measured against.
  //
  // No cron and no server — the first person to open the app after a week
  // ends writes that week. It's idempotent by week, so it doesn't matter how
  // many of them do it, and the standings it captures are as of that first
  // open rather than midnight on the Sunday, which is close enough for a
  // number that only ever reads "up 1".
  //
  // Every failure path here does nothing at all. A read that fails must
  // never reach recordWeek as an empty list — that would append this week to
  // nothing and write it back over every week we had.
  useEffect(() => {
    if (!gid || !players.length) return;
    let alive = true;
    (async () => {
      try {
        const week = weekEndingFor();
        const existing = await loadSnapshots(gid);
        if (!alive || alreadyRecorded(existing, week)) return;
        const ranks = rankMaps(players, matches, elo, wdl).off;
        if (!Object.keys(ranks).length) return;
        await recordWeek(gid, buildSnapshots(ranks, elo, week), week);
      } catch {
        // Left for the next open. Movement is a nicety; losing a week of it
        // is not worth showing anybody an error over.
      }
    })();
    return () => { alive = false; };
  }, [gid, players, matches, elo, wdl]);

  // The weeks already on record, for the movement arrows. A failed read
  // leaves this empty and every arrow simply doesn't render, which is the
  // right answer: we don't know, and "no change" would be a claim.
  useEffect(() => {
    let alive = true;
    if (!gid) return;
    loadSnapshots(gid).then((s) => { if (alive) setSnapshots(s); }).catch(() => {});
    return () => { alive = false; };
  }, [gid]);

  /**
   * A season closes itself on the day after its last day (brief item 1).
   *
   * There is no server clock to do it, so whoever opens the app first does —
   * close_season_if_due() checks the date itself and returns true to that
   * one caller only, so exactly one app posts the winners however many open
   * at once. The podium is the frozen one: matches dated in the season and
   * logged before now (core/seasonStandings.ts).
   */
  const closingSeason = seasonsState.current;
  useEffect(() => {
    const s = closingSeason;
    const ps = gdata.players || [];
    if (!s || !seasonsState.installed || !isDueToClose(s) || !ps.length) return;
    let alive = true;
    (async () => {
      const closed = await closeSeasonIfDue(s.id);
      if (!alive) return;
      if (closed) postSeasonWinners(s);
      void seasonsState.reload();
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closingSeason?.id, seasonsState.installed, (gdata.players || []).length]);

  // A pending result waits for the opponent to agree it — but only ever for
  // matches logged after this existed (`loggedAt`), so we never mass-confirm
  // an old backlog someone hasn't dealt with yet.
  useEffect(() => {
    const now = Date.now();
    const stale = matches.filter((m) => isUnconfirmedResult(m) && m.loggedAt && now - m.loggedAt > CONFIRM_WINDOW_MS);
    if (stale.length) {
      const ids = new Set(stale.map((m) => m.id));
      setMatches(matches.map((m) => (ids.has(m.id) ? { ...m, status: "confirmed" } : m)));
    }
  }, [matches]);
  // A delete request goes through 24h after it's made, if nobody's acted on
  // it — same silent-timeout shape as the pending-match sweep above.
  useEffect(() => {
    const DAY = 24 * 3600 * 1000;
    const now = Date.now();
    // A rejected legacy claim keeps its rejection time here too, but it is
    // not a delete request: an organiser's app clears it after two weeks
    // (only staff may delete it), once its claimer has had time to be told.
    const due = matches.filter((m) => m.deleteRequestedAt && (isLegacyRejected(m)
      ? canManageMatches && now - m.deleteRequestedAt > REJECTED_KEEP_MS
      : !!m.deleteRequestedBy && now - m.deleteRequestedAt > DAY));
    if (due.length) {
      const ids = new Set(due.map((m) => m.id));
      setMatches(matches.filter((m) => !ids.has(m.id)));
    }
  }, [matches]);
  const confirmMatch = (id) => setMatches(matches.map((m) => m.id === id ? { ...m, status: "confirmed" } : m));
  // Agreeing a claimed legacy year makes it legacy — never "confirmed", which
  // would put a 2018 result into every rating (core/matchStatus.ts).
  // "Not right" (Sam, 2026-10-30): the claim comes off both profiles at
  // once and its claimer is told in the bell. Kept as a rejected row only so
  // there is something to tell them from (core/matchStatus.ts).
  const rejectLegacy = (id) => { setMatches(matches.map((m) => (m.id === id && m.status === "legacy_claimed" ? { ...m, status: "legacy_rejected", deleteRequestedAt: Date.now() } : m))); flash("Taken off — they'll be told"); };
  const agreeLegacy = (id) => { setMatches(matches.map((m) => (m.id === id && m.status === "legacy_claimed" ? { ...m, status: "legacy" } : m))); flash("Agreed — it's in your legacy years"); };
  // Disputing no longer deletes (Sam, 2026-10-21: "deleting the result means
  // one person can wipe a match they lost"). The result is marked disputed,
  // counts for nothing, and waits for an organiser in Run your club.
  const disputeMatch = (id) => {
    setMatches(matches.map((m) => (m.id === id ? { ...m, status: "disputed" } : m)));
    flash("Disputed — the organisers will decide");
  };
  // Taking back a result you logged yourself, before anyone agreed it: still a
  // delete, because it was only ever your claim. Also what an organiser's
  // "Remove it" does to a disputed result. A competition tie it settled opens
  // again, so the game can be played or re-entered.
  const removeResult = (id) => saveData({
    ...gdata,
    matches: gdata.matches.filter((m) => m.id !== id),
    fixtures: (gdata.fixtures || []).map((f) => (f.matchId === id ? { ...f, done: false, winner: undefined, matchId: undefined } : f)),
  });
  // An organiser's ruling on a dispute is a correction like any other:
  // logged, and both players told (adminCorrect).
  const keepDisputed = (id) => adminCorrect(id, { status: "confirmed" });
  const removeDisputed = (id) => adminCorrect(id, null);
  const updateGroup = (id, patch) => saveGroups(groups.map((g) => g.id === id ? { ...g, ...patch } : g));
  const removePlayer = (id) => saveData({ ...gdata, players: gdata.players.filter((p) => p.id !== id), matches: gdata.matches.filter((m) => m.p1 !== id && m.p2 !== id) });
  const ranked = useMemo(() => {
    const arr = players.filter((p) => !p.inactive);
    const avgOpp = {};
    players.forEach((p) => { avgOpp[p.id] = { sum: 0, n: 0 }; });
    matches.filter((m) => countsAsPlayed(m)).forEach((m) => {
      if (avgOpp[m.p1]) { avgOpp[m.p1].sum += (elo[m.p2] ?? 0); avgOpp[m.p1].n++; }
      if (avgOpp[m.p2]) { avgOpp[m.p2].sum += (elo[m.p1] ?? 0); avgOpp[m.p2].n++; }
    });
    const recScore = (p) => {
      const r = wdl[p.id] || { w: 0, d: 0, l: 0, gp: 0 };
      if (!r.gp) return -1;
      const activity = r.gp / (r.gp + 5);
      const ao = avgOpp[p.id].n ? avgOpp[p.id].sum / avgOpp[p.id].n : 0;
      const oppFactor = Math.max(0.5, Math.min(2, 1 + ao / 200));
      return winPct(r) * activity * oppFactor;
    };
    const formScoreOf = (p) => (form[p.id] || []).slice(-5).reduce((s, x) => s + (x === "W" ? 1 : x === "L" ? -1 : 0), 0);
    if (rankingMode === "elo") arr.sort((a, b) => (elo[b.id] ?? START_ELO) - (elo[a.id] ?? START_ELO));
    else if (rankingMode === "record") arr.sort((a, b) => recScore(b) - recScore(a) || (wdl[b.id]?.w ?? 0) - (wdl[a.id]?.w ?? 0));
    else if (rankingMode === "winpct") arr.sort((a, b) => { const ra = wdl[a.id] || { gp: 0 }, rb = wdl[b.id] || { gp: 0 }; if (!ra.gp && !rb.gp) return 0; if (!ra.gp) return 1; if (!rb.gp) return -1; return winPct(rb) - winPct(ra) || rb.gp - ra.gp; });
    else if (rankingMode === "form") arr.sort((a, b) => { const ra = wdl[a.id] || { gp: 0 }, rb = wdl[b.id] || { gp: 0 }; if (!ra.gp && !rb.gp) return 0; if (!ra.gp) return 1; if (!rb.gp) return -1; return formScoreOf(b) - formScoreOf(a) || (rb.w ?? 0) - (ra.w ?? 0); });
    else { const off = officialPoints; arr.sort((a, b) => ((off[b.id] ?? -1e9) - (off[a.id] ?? -1e9)) || ((elo[b.id] ?? 0) - (elo[a.id] ?? 0)) || ((wdl[a.id]?.gp ?? 0) - (wdl[b.id]?.gp ?? 0))); }
    return arr;
  }, [players, elo, wdl, form, matches, rankingMode, officialPoints]);

  /**
   * Your place across Rally, and in the leagues you are in but not looking at.
   *
   * Up here with the other hooks, above every early return, rather than down
   * beside the value it wanted. That is the exact crash §8 records: this
   * component returns early while it loads, so an effect below those returns
   * runs on the second render and not the first, React counts more hooks than
   * last time, and throws. It finds its player row in gdata instead of using
   * the one derived further down — one find, and the hook stays where it has
   * to be.
   *
   * Only while Home is on screen, since that is the only place it shows and
   * the other-league half costs a full league load each. Both loaders cache —
   * sixty seconds for the global table, two minutes for the places — so
   * moving between tabs re-runs nothing.
   *
   * Failures are swallowed per source: a standing nobody could load is one
   * fewer slide, and the league you are actually looking at is already on
   * screen and never at risk from any of it.
   */
  useEffect(() => {
    const mineRow = (gdata.players || []).find((p: any) => p.id === gdata.me);
    if (tab !== "home" || !myAuthId || !mineRow || !gid || isFriendlyLeague(gid)) return;
    let alive = true;
    (async () => {
      const found: Standing[] = [];
      try {
        const place = await globalRankFor(globalKeyFor(mineRow));
        if (place) {
          found.push({
            scope: "Across Southwood",
            rank: place.rank,
            // A provisional player has no place on the global table — it
            // prints a dash and a count, and so does this, rather than a
            // number that screen would refuse to show.
            note: place.provisional ? place.played + " played" : null,
            // Named, because this slide and the league slide are two different
            // metrics on two different scales. See Standing.unit.
            unit: place.unit,
            rating: place.rating,
            footer: place.provisional
              ? "Ranked at " + PROVISIONAL_GAMES + " matches"
              : ordinal(place.rank ?? 0) + " of " + place.of + " across every club",
          });
        }
      } catch {}
      try {
        const others = (await listMyLeagues()).filter((l: any) => l.id !== gid);
        if (others.length) {
          const places = await myLeaguePlaces(others, myAuthId);
          places.forEach((pl) => found.push({ scope: pl.name, rank: pl.place, rating: pl.rating, unit: RATING_UNIT_ALL, footer: ordinal(pl.place) + " of " + pl.of + " ranked" }));
        }
      } catch {}
      if (alive) setOtherStandings(found);
    })();
    return () => { alive = false; };
  }, [tab, myAuthId, gid, gdata]);


  // Your year on one card (core/yearRecap.ts), 25 December to 31 January.
  // Counted from the matches on every change, so a game logged between
  // Christmas and New Year is in it straight away. One club at a time.
  // Up here because hooks must run before the early returns below, and only
  // ever for your own row: meId further down falls back to the first player.
  const recapOn = recapWindow();
  const recapMe = players.some((p) => p.id === gdata.me) ? gdata.me : null;
  const myRecap = useMemo(
    () => recapOn && recapMe && !personal
      ? yearRecap(recapMe, recapOn.year, players, matches, doublesEnabled ? doubles.matches : [])
      : null,
    [recapOn?.year, recapMe, personal, players, matches, doublesEnabled, doubles.matches], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // A card for each year (Sam: "a card for each year and you can compare
  // them"), each counted only when it is opened.
  const recapLoad = useCallback(
    (y: number) => y === myRecap?.year ? myRecap : recapMe ? yearRecap(recapMe, y, players, matches, doublesEnabled ? doubles.matches : []) : null,
    [myRecap, recapMe, players, matches, doublesEnabled, doubles.matches],
  );
  const recapSide = myRecap && (myRecap.singles || myRecap.doubles);
  const recapNote = myRecap && recapSide ? {
    year: myRecap.year,
    text: `Your ${myRecap.year} year recap is ready: ${recapSide.played} ${recapSide.played === 1 ? "match" : "matches"}${myRecap.singles ? "" : " of doubles"}, ${recapSide.winRate}% won`,
  } : null;
  if (friendlyUnavailable) return (
    <div style={{ ...wrap, minHeight: "100vh", padding: "24px 18px 24px" }}>
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <div style={{ fontFamily: body, fontWeight: 600, fontSize: 20, color: CHALK }}>Friendlies aren&apos;t switched on yet</div>
        <div style={{ fontFamily: body, fontWeight: 500, fontSize: 14, color: MUTED, marginTop: 10, lineHeight: 1.55 }}>
          Matches outside a league need one database update that hasn&apos;t been
          run — <span style={{ color: CHALK }}>supabase/schema_friendly_players.sql</span>.
          Nothing is broken, and your clubs are unaffected.
        </div>
        <button
          onClick={() => { if (typeof window !== "undefined") window.location.href = "/"; }}
          style={{ width: "100%", background: BALL, color: COURT, border: "none", borderRadius: 16, padding: "13px 14px", marginTop: 18, cursor: "pointer", fontFamily: body, fontWeight: 600, fontSize: 15 }}
        >
          Back to your clubs
        </button>
      </div>
    </div>
  );

  if (loadError) return (
    <div style={{ ...wrap, display: "grid", placeItems: "center", minHeight: "100vh" }}>
      <div style={{ textAlign: "center", maxWidth: 300 }}>
        <div style={{ color: CHALK, fontFamily: body, fontSize: 15, marginBottom: 6 }}>Couldn&apos;t load this club</div>
        <div style={{ color: MUTED, fontFamily: body, fontSize: 13, marginBottom: 16 }}>Your data is safe — this was just a connection problem. Nothing was changed.</div>
        <button onClick={() => boot()} style={{ background: BALL, color: COURT, border: "none", borderRadius: 12, padding: "11px 20px", fontFamily: body, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>Try again</button>
      </div>
    </div>
  );
  // Opening a club: Home's shape in grey (2026-10-31), not a splash — the
  // branded splash is for the app starting, this is just the club arriving.
  // A cold open keeps the splash up until the club is ready, so it lifts
  // straight off the real screen (LoadingScreen's liftSplash); a club switch
  // later on shows the skeleton.
  if (loading) {
    if (splashHasLifted()) return <AppSkeleton />;
    const first = String(displayName || "").trim().split(/\s+/)[0];
    return <LoadingScreen label={first ? `Welcome back, ${first}` : "Loading your club"} />;
  }

  if (claimUI) {
    const showSuggestion = claimUI.candidate && !declinedCandidate;
    return (
      <div style={{ position: "fixed", inset: 0, background: COURT, zIndex: 100, overflowY: "auto" }}>
        {showSuggestion ? (
          <PlayerClaim player={claimUI.candidate} onClaim={() => resolveClaim(claimUI.candidate)} onNotMe={() => setDeclinedCandidate(true)} />
        ) : (
          <div style={{ maxWidth: 620, margin: "0 auto", padding: "40px 20px 60px" }}>
            <div style={{ fontFamily: body, fontWeight: 600, color: BALL, fontSize: 13 }}>Welcome{claimUI.nameToUse ? ", " + claimUI.nameToUse : ""}</div>
            <h1 style={{ fontFamily: body, fontWeight: 700, color: CHALK, margin: "6px 0 16px", fontSize: 24, lineHeight: 1.2 }}>Is one of these you?</h1>
            <div style={{ fontFamily: body, fontSize: 13, color: MUTED, marginBottom: 18, lineHeight: 1.5 }}>Pick your existing player to inherit its history — nothing gets claimed automatically, you choose. Or start a brand new profile.</div>
            <div style={listCard}>
              {claimUI.others.filter((p) => !claimUI.candidate || p.id !== claimUI.candidate.id).map((p) => (
                <button key={p.id} onClick={() => resolveClaim(p)} style={listRow}>
                  <Avatar player={p} size={36} />
                  <span style={{ flex: 1, fontFamily: body, fontSize: 15, color: CHALK, fontWeight: 600 }}>{p.name}{p.last ? " " + p.last : ""}</span>
                  <span style={{ color: BALL, fontFamily: body, fontWeight: 600, fontSize: 13 }}>Claim ›</span>
                </button>
              ))}
            </div>
            <button onClick={() => resolveClaim(null)} style={{ width: "100%", background: "transparent", border: "none", borderRadius: 12, padding: "13px 14px", marginTop: 12, cursor: "pointer", color: MUTED, fontFamily: body, fontWeight: 600, fontSize: 13 }}>
              None of these — create a new profile
            </button>
          </div>
        )}
      </div>
    );
  }

  const groupStored = groups.find((g) => g.id === gid) || { id: gid, name: "Club", ownerId: null, requireSetup: undefined, season: undefined };
  // `season` is the running season from useSeasons, in the shape every older
  // screen reads ({ name, start, end } in ms) plus the new fields; the old
  // blob's own copy is only the fallback inside useSeasons. `lastSeason` is
  // the most recent ended one, for its frozen standings and podium.
  const group: any = { ...groupStored, season: seasonForScreens(seasonsState.current), lastSeason: seasonForScreens(seasonsState.lastEnded) };

  /** The announcement for a season that has just closed — by date or by hand. */
  const postSeasonWinners = (s: any) => {
    const ps = gdata.players || [];
    const pod = seasonPodium(ps, gdata.matches || [], { ...s, endedAt: Date.now() }, SEASON_RANK_GAMES);
    const nameOfId = (id: string) => fullNameOf(ps.find((p: any) => p.id === id));
    addPost(seasonClosedPost(s.name, pod.map((p) => ({ name: nameOfId(p.playerId), place: p.place })), seasonCompetitionWinners(s.id)), true);
  };
  const startSeason = async (v: { name: string; startsOn: string; endsOn: string | null }) => {
    if (!gid) return;
    await createSeason(gid, v);
    await seasonsState.reload();
    flash(v.name + " started");
  };
  const editSeason = async (id: string, patch: { name?: string; endsOn?: string | null }) => {
    await updateSeason(id, patch);
    await seasonsState.reload();
    flash("Season saved");
  };
  const endSeasonNow = async (s: any) => {
    await endSeason(s.id);
    postSeasonWinners(s);
    await seasonsState.reload();
    flash(s.name + " has ended");
  };

  /** Who tops a league-format competition: names, or several joined if level. */
  const competitionLeader = (c: any): string | null => {
    const entries = comps.pairs.filter((p) => p.competitionId === c.id);
    const results = c.kind === "singles"
      ? singlesCompetitionView(c.id, comps.pairs, fixtures, matches).results
      : doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).results;
    if (!results.length) return null;
    const rows = leagueTable(entries, results, c.pointsWin, c.pointsDraw).filter((r) => r.place === 1 && r.played > 0);
    const nameOfEntry = (id: string) => {
      const e = entries.find((x) => x.id === id);
      if (!e) return "";
      const one = (pid: string | null) => fullNameOf(players.find((p: any) => p.id === pid));
      return e.p2 ? one(e.p1) + " & " + one(e.p2) : one(e.p1);
    };
    return rows.length ? rows.map((r) => nameOfEntry(r.pairId)).join(" and ") : null;
  };

  /** Each league-format competition in a season, and who topped it. */
  const seasonCompetitionWinners = (seasonId: string): Array<{ competition: string; name: string }> => {
    const out: Array<{ competition: string; name: string }> = [];
    for (const c of comps.competitions) {
      if ((c as any).seasonId !== seasonId || c.format !== "league") continue;
      const top = competitionLeader(c);
      if (top) out.push({ competition: c.name, name: top });
    }
    return out;
  };
  const meId = players.some((p) => p.id === gdata.me) ? gdata.me : players[0]?.id;
  // "10–3" (ahead–behind) under each name in a singles league table, all time.
  const people = peopleCounts(matches);
  const singlesVsOf = (e: { p1: string }) => (e.p1 ? peopleLine(people[e.p1]) || undefined : undefined);


  /**
   * Asked once, then never again.
   *
   * Kept in user_storage rather than on the player row: it is a fact about
   * this person's relationship with the app, not about the player, and it
   * needs no migration. Answering counts as being asked — so does saying not
   * now, because a prompt that returns after you declined it is not a prompt,
   * it is nagging.
   */

  // Gated on the real league_members.role from Postgres, not the group's
  // ownerId field — that field is never actually persisted anywhere, so it
  // silently fell back to "whoever's currently looking at the screen" and
  // gave every member the same bulk-delete/direct-edit powers as the
  // league's real owner. Only owner/editor gets these.
  const canManageMatches = !!meId && (leagueRole === "owner" || leagueRole === "editor");

  /**
   * A level an owner or editor filled in for somebody who never has.
   *
   * Deliberately not routed through saveData. Every other player write goes
   * out as a whole row and is refused on any row with an auth_id — which is
   * the protection, not an obstacle. This writes four separate columns through
   * set_player_level_estimate(), so the local state is patched directly here
   * rather than through setPlayers, which would try to save the row again and
   * be refused.
   */
  const saveLevelEstimate = async (id: string, level: any, history: any[]) => {
    await setLevelEstimate(id, level, history);
    setGdata((g: any) => ({
      ...g,
      players: (g.players || []).map((p: any) =>
        p.id === id ? { ...p, levelEstimate: level, levelEstimateHistory: history } : p),
    }));
  };
  /**
   * Levels are the organisers' (brief item 2, schema_levels_organisers.sql).
   * Every change goes through set_player_level with a dated period added by
   * withLevelChange, so the level and the history that dates it never part.
   * Local state is patched directly, like saveLevelEstimate: a setPlayers save
   * would try to write the row again, and for a signed-up player that write
   * is (rightly) refused.
   */
  const canSetLevels = !!canManageMatches;
  const thisMonth = () => londonDay().slice(0, 7);
  const patchPlayerLocal = (id: string, patch: any) =>
    setGdata((g: any) => ({ ...g, players: (g.players || []).map((p: any) => (p.id === id ? { ...p, ...patch } : p)) }));
  const setLevelFor = async (id: string, level: { cat: string; sub: string } | null) => {
    const p = players.find((x) => x.id === id);
    const history = withLevelChange(p?.levelHistory, level, thisMonth());
    // Optimistic (2026-10-31), like every save below: the screen changes
    // first, and a refusal puts the old values back with the reason.
    patchPlayerLocal(id, { level, levelHistory: history });
    try {
      await setPlayerLevel(id, level, history);
      flash("Level saved for " + fullNameOf(p));
    } catch (e: any) { patchPlayerLocal(id, { level: p?.level, levelHistory: p?.levelHistory }); flash(e?.message || "Couldn't save that level."); throw e; }
  };
  const setHistoryFor = async (id: string, periods: any[]) => {
    const p = players.find((x) => x.id === id);
    const sealed = sealTimeline(periods);
    const open = sealed.length && sealed[sealed.length - 1].to == null ? sealed[sealed.length - 1] : null;
    const level = open ? { cat: open.cat, sub: open.sub } : (p?.level ?? null);
    patchPlayerLocal(id, { level, levelHistory: sealed });
    try {
      await setPlayerLevel(id, level, sealed);
    } catch (e: any) { patchPlayerLocal(id, { level: p?.level, levelHistory: p?.levelHistory }); flash(e?.message || "Couldn't save that history."); throw e; }
  };
  // Renaming anybody in the club, signed up or not (Sam, 2026-10-24).
  const setNameFor = async (id: string, name: string, last: string) => {
    const p = players.find((x) => x.id === id);
    patchPlayerLocal(id, { name: name.trim(), last: last.trim() || undefined });
    try {
      await setPlayerName(id, name, last);
      flash("Name saved");
    } catch (e: any) { patchPlayerLocal(id, { name: p?.name, last: p?.last }); flash(e?.message || "Couldn't save that name."); throw e; }
  };
  // Starting rating and record: the same organiser door (Sam, 2026-10-21).
  const setStartFor = async (id: string, elo: number | null, record: { w: number; d: number; l: number } | null) => {
    const p = players.find((x) => x.id === id);
    patchPlayerLocal(id, { initialElo: elo ?? undefined, initialRecord: record ?? undefined });
    try {
      await setPlayerStart(id, elo, record);
      flash("Starting record saved for " + fullNameOf(p));
    } catch (e: any) { patchPlayerLocal(id, { initialElo: p?.initialElo, initialRecord: p?.initialRecord }); flash(e?.message || "Couldn't save that."); throw e; }
  };
  // A UTR (schema_player_utr.sql): saved through the organiser door, then the
  // stars follow from it through setLevelFor, so the level history dates the
  // change like any other. Clearing a UTR leaves the stars where they are.
  const setUtrFor = async (id: string, utr: number | null) => {
    const p = players.find((x) => x.id === id);
    patchPlayerLocal(id, { utr: utr ?? undefined });
    try {
      await setPlayerUtr(id, utr);
    } catch (e: any) { patchPlayerLocal(id, { utr: p?.utr }); flash(e?.message || "Couldn't save that UTR."); throw e; }
    if (utr != null) await setLevelFor(id, levelForUtr(utr));
    else flash("UTR cleared for " + fullNameOf(p));
  };
  const reloadLevelRequests = () => {
    if (!gid || isFriendlyLeague(gid) || gid === DEV_LEAGUE_ID) return;
    loadLevelRequests(gid).then(setLevelRequests).catch(() => {});
  };
  const decideRequest = async (r: LevelRequest, approve: boolean) => {
    if (approve) await setLevelFor(r.playerId, r.level);
    await decideLevelRequest(r.id, approve ? "approved" : "declined");
    reloadLevelRequests();
    if (!approve) flash("Request declined");
  };
  const askForLevel = async (level: { cat: string; sub: string }, note: string) => {
    if (!gid || !meId) return;
    await requestLevelChange(gid, meId, level, note);
    reloadLevelRequests();
    flash("Sent to the organisers");
  };

  const me = players.find((p) => p.id === meId);
  const finishOnboarding = (hist) => {
    if (hist && meId) {
      // `hist` may be either the previous array form or the new object form
      // { levelHistory, initialRecord, initialElo } — handle both.
      if (Array.isArray(hist)) {
        const last = hist[hist.length - 1];
        setPlayers(players.map((p) => p.id === meId ? { ...p, levelHistory: hist, level: last ? { cat: last.cat, sub: last.sub } : p.level } : p));
      } else {
        const last = (hist.levelHistory || []).slice(-1)[0];
        setPlayers(players.map((p) => p.id === meId ? {
          ...p,
          levelHistory: hist.levelHistory || p.levelHistory,
          level: last ? { cat: last.cat, sub: last.sub } : p.level,
          initialRecord: hist.initialRecord || p.initialRecord,
          initialElo: hist.initialElo || p.initialElo,
          utr: hist.utr ?? p.utr,
        } : p));
      }
    }
    setOnboarded(true); persistSettings({ onboarded: true });
  };
  // How many active players nobody has recorded a level history for. Their
  // matches count flat, so this is a number worth carrying into the menu.
  // An admin estimate counts: the badge is about whether the ratings can
  // grade those matches, and they grade an estimate exactly as they grade a
  // claim. A badge that stayed lit after the repair was done would send
  // somebody back to a screen with nothing left to do on it.
  const missingLevelHistory = players.filter((p) =>
    !p.inactive
    && !(p.levelHistory && p.levelHistory.length)
    && !(p.levelEstimateHistory && p.levelEstimateHistory.length)).length;
  const pendingForMe = matches.filter((m) => isUnconfirmedResult(m) && (m.p1 === meId || m.p2 === meId) && m.reportedBy !== meId).length;
  const homeData = (() => {
    if (!meId) return null;
    const mine = matches.filter((m) => m.p1 === meId || m.p2 === meId);
    const iAm = (m) => (m.p1 === meId ? "p1" : "p2");
    const first = (id) => players.find((p) => p.id === id)?.name || "them";

    // Where you stand: the Table's own default view, so the place here is the
    // place there (Sam, 2026-10-22 — one ranking, and the card follows it).
    // This season while one is running, all time otherwise; people marked
    // inactive or not seen for a year are not listed, as on the Table.
    // glickoStandings applies the same match count, ± line and tiebreak.
    // Not a memo: this sits below the screen's early returns, and Glicko over
    // a club's history is a few milliseconds.
    // No weekly arrow: the snapshots record Official places, not these.
    const rec = wdl[meId];
    const standing = (() => {
      if (!rec || !rec.gp) return null;
      // Not until the seasons are known: season or all time decides the
      // place, and guessing first is what flashed "2nd" before "4th".
      if (!seasonsState.loaded) return null;
      const cutoff = Date.now() - 365 * 86400000;
      const recent = new Set<string>();
      matches.forEach((m) => { if (countsAsPlayed(m) && m.date >= cutoff) { recent.add(m.p1); recent.add(m.p2); } });
      const eligible = (id: string) => recent.has(id) && !players.find((p) => p.id === id)?.inactive;
      const run = group?.season;
      const inSeason = run ? matches.filter((m) => m.date >= run.start && (run.end == null || m.date <= run.end)) : null;
      // In a season you have not played in yet, the all-time place stands in
      // rather than the card vanishing on the first day of a new season.
      const useSeason = !!inSeason && inSeason.some((m) => countsAsPlayed(m) && (m.p1 === meId || m.p2 === meId));
      const st = glickoStandings(players, useSeason ? inSeason! : matches, { minGames: useSeason ? SEASON_RANK_GAMES : PROVISIONAL_GAMES, eligible });
      const status = st.status[meId];
      if (!status) return null;
      const left = (useSeason ? SEASON_RANK_GAMES : PROVISIONAL_GAMES) - (st.played[meId] || 0);
      return {
        rank: status === "placed" ? st.place[meId] : (null as any),
        note: status === "provisional" ? "Provisional" : status === "short" ? `${left} more to rank` : null,
        rating: Math.round(st.table.rating[meId]),
        unit: useSeason ? RATING_UNIT_SEASON : RATING_UNIT_ALL,
        movement: null,
        form: (form[meId] || []).slice(-5),
        footer: status === "placed" ? ordinal(st.place[meId]) + " of " + st.of + " ranked" : null,
      };
    })();

    // Results you logged that the other player hasn't agreed to yet. Only
    // yours: nudging asks somebody to confirm something, and a result they
    // logged is waiting on you, not on them.
    const pending = mine
      .filter((m) => isUnconfirmedResult(m) && m.reportedBy === meId)
      .map((m) => {
        const them = first(m.p1 === meId ? m.p2 : m.p1);
        const remaining = m.loggedAt ? m.loggedAt + CONFIRM_WINDOW_MS - Date.now() : null;
        return {
          matchId: m.id,
          headline: m.winner === "draw" ? "You drew with " + them
            : m.winner === iAm(m) ? "You beat " + them : "You lost to " + them,
          score: m.score || null,
          waitingOn: them,
          // Null where there is no loggedAt: those results predate the
          // auto-confirm sweep and never expire, so the card says nothing
          // about timing rather than inventing a deadline.
          autoConfirmsInHours: remaining === null ? null : Math.max(0, Math.ceil(remaining / 3600000)),
          nudgedAt: m.nudgedAt ?? null,
        };
      });

    // Only a booked fixture can fill this tile. An unbooked one has no when,
    // and "next up" without a when is not next anything.
    //
    // Sorted, not found. It used to take whichever booked fixture came first
    // in the array, so "next up" could be three weeks out while one tomorrow
    // sat below it — the tile was answering a different question to the one
    // its label asks.
    const bookedNext = (fixtures || [])
      .filter((f) => !f.done && !f.outcome && f.booked && (f.p1 === meId || f.p2 === meId))
      .map((f) => ({ f, t: new Date(f.booked).getTime() }))
      .filter((x) => !isNaN(x.t))
      .sort((a, b) => a.t - b.t)[0]?.f;

    // The other half of the booking loop. A match whose time has been and
    // gone, with no result — ask about it on Home rather than waiting for
    // somebody to remember to visit Fixtures.
    //
    // Measured from the END of the match, not its start: being asked how it
    // went while you are still on court is worse than not being asked.
    //
    // And it stops asking after AUTO_CANCEL_DAYS. A card that has been
    // ignored for a week is not going to be answered, and one that never
    // goes away teaches you to look past that part of the screen. The
    // fixture stays on Fixtures, still enterable — giving up on asking is
    // not the same as deciding it never happened.
    const nowMs = Date.now();
    const awaitingResult = (fixtures || [])
      .filter((f) => !f.done && !f.outcome && f.booked && (f.p1 === meId || f.p2 === meId))
      .map((f) => ({ f, ends: new Date(f.booked).getTime() + (f.durationMinutes || DEFAULT_DURATION_MINUTES) * 60000 }))
      .filter((x) => !isNaN(x.ends) && nowMs > x.ends && nowMs < x.ends + AUTO_CANCEL_DAYS * 86400000)
      .sort((a, b) => a.ends - b.ends)
      .map(({ f }) => {
        const oppId = f.p1 === meId ? f.p2 : f.p1;
        const opp = players.find((p) => p.id === oppId);
        return { fixtureId: f.id, opponent: opp ? fullNameOf(opp) : first(oppId), opponentFirst: first(oppId), meIsP1: f.p1 === meId, when: f.booked };
      });

    let nextUp: any = null;
    if (bookedNext) {
      const oppId = bookedNext.p1 === meId ? bookedNext.p2 : bookedNext.p1;
      const opp = players.find((p) => p.id === oppId);
      // Read the prediction engine, never write to it. predictProb returns
      // null-ish only when it has nothing at all to go on.
      let pct: number | null = null;
      try {
        const raw = predictProb(meId, oppId, matches, elo, players);
        pct = raw == null || isNaN(raw) ? null : Math.round(raw * 100);
      } catch { pct = null; }
      nextUp = {
        opponent: opp ? fullNameOf(opp) : first(oppId),
        when: bookedNext.booked,
        winChance: pct,
        line: nextUpLine(pct),
      };
    }

    // Calendar spans, not rolling windows: "this month" is what the tile
    // says, and people read it as the month they are in. The week starts
    // Monday, which is what a club season runs on — a Sunday start would
    // put last night's match in "this week" on a Sunday morning.
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(midnight);
    weekStart.setDate(midnight.getDate() - ((midnight.getDay() + 6) % 7));
    const spans: { label: string; from: number }[] = [
      { label: "This week", from: weekStart.getTime() },
      { label: "This month", from: new Date(now.getFullYear(), now.getMonth(), 1).getTime() },
      { label: "This year", from: new Date(now.getFullYear(), 0, 1).getTime() },
    ];
    const played = mine.filter((m) => countsAsPlayed(m));
    // Every span, including the empty ones. They were filtered out at first,
    // on the reasoning that a loop landing on "nothing yet" reads as broken —
    // Sam's answer was that he knows he has not played this week and still
    // wants to see it, which is the better argument: an empty week is a fact
    // about his week, and a tile that quietly omits it is a tile you cannot
    // trust to be showing you everything.
    const periods = spans.map(({ label, from }) => {
      const within = played.filter((m) => m.date >= from);
      const w = within.filter((m) => m.winner === iAm(m)).length;
      const l = within.filter((m) => m.winner !== "draw" && m.winner !== iAm(m)).length;
      // Different people, not matches played. Six games against one person is
      // a rivalry and six against six is a season, and the Opponents tile is
      // there to tell those apart.
      //
      // Beaten and lost-to are counted the same way and deliberately overlap:
      // split a pair of matches with somebody and they are in both, because
      // you did beat them and you did lose to them. The two therefore do not
      // have to add up to the number faced, and forcing them to would mean
      // picking which of those two true things to throw away.
      const faced = new Set<string>();
      const beaten = new Set<string>();
      const lostTo = new Set<string>();
      within.forEach((m) => {
        const them = m.p1 === meId ? m.p2 : m.p1;
        faced.add(them);
        if (m.winner === "draw") return;
        if (m.winner === iAm(m)) beaten.add(them); else lostTo.add(them);
      });
      return {
        label, w, l,
        // No matches means no win rate — 0/0 is not 0%. The tile says so in
        // words instead.
        winRate: within.length ? Math.round((w / within.length) * 100) : null,
        opponents: faced.size,
        beaten: beaten.size,
        lostTo: lostTo.size,
        played: within.length,
      };
    });

    // ---------------------------------------------------------------- focus
    //
    // The middle of Home. Sam, 2026-09-22: three cards were spending their
    // whole area saying nothing had happened. What replaces them depends on
    // whether anything has.

    const week = periods[0];               // spans[0] is "This week"
    const weekMatches = played
      .filter((m) => m.date >= spans[0].from)
      .sort((a, b) => a.date - b.date);

    // Days since the last match, counted in whole days from midnight to
    // midnight — not from the kick-off time, which would call a match played
    // this morning "0" and one played last night "1".
    const dayStart = (ts: number) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const lastPlayed = played.length ? played.reduce((a, b) => (a.date > b.date ? a : b)) : null;
    const daysSince = lastPlayed ? Math.max(0, Math.round((midnight.getTime() - dayStart(lastPlayed.date)) / 86400000)) : null;
    const lastMatch = lastPlayed ? (() => {
      const them = lastPlayed.p1 === meId ? lastPlayed.p2 : lastPlayed.p1;
      const opp = players.find((p) => p.id === them);
      return {
        opponent: opp ? fullNameOf(opp) : first(them),
        outcome: (lastPlayed.winner === "draw" ? "D" : lastPlayed.winner === iAm(lastPlayed) ? "W" : "L") as "W" | "D" | "L",
        date: lastPlayed.date,
      };
    })() : null;


    /**
     * Two people worth playing next.
     *
     * Sam widened this from "the person immediately above you" — "maybe we
     * have suggested and it has Zaach or Charlie for example as suggested to
     * book against". One name reads as a verdict about the table; two read as
     * an invitation, which is what it is.
     *
     * Ranked on nearness in the table, with a nudge towards people you have
     * not played lately. Both halves matter: the closest player is the best
     * game, and the one you have not seen for six months is the one a
     * suggestion is actually FOR — a card recommending the person you played
     * on Tuesday is telling you something you already knew.
     *
     * Deliberately carries no metric. The old version printed an Official
     * gap, which meant pinning this card to one ranking while the card above
     * it cycled through others; a reason in words cannot disagree with its
     * neighbour, and says more to somebody deciding who to call.
     */
    const suggestions = (() => {
      if (!meId || !officialRanks[meId]) return [];
      const myRank = officialRanks[meId];
      const lastPlayedWith: Record<string, number> = {};
      played.forEach((m) => {
        const them = m.p1 === meId ? m.p2 : m.p1;
        if (!lastPlayedWith[them] || m.date > lastPlayedWith[them]) lastPlayedWith[them] = m.date;
      });
      const DAY = 86400000;
      const scored = players
        .filter((p) => !p.inactive && p.id !== meId && officialRanks[p.id])
        .map((p) => {
          const places = Math.abs(officialRanks[p.id] - myRank);
          const since = lastPlayedWith[p.id] ? (Date.now() - lastPlayedWith[p.id]) / DAY : null;
          // Nearness dominates; staleness breaks the ties it leaves. Capped
          // at 180 days so somebody you have never played does not outrank
          // the whole table on novelty alone.
          const stale = since === null ? 120 : Math.min(180, since);
          return { p, places, since, score: places * 10 - stale / 12 };
        })
        .sort((a, b) => a.score - b.score)
        .slice(0, 2);

      // ONE fact, not two. The first version joined the placement and the
      // staleness — "One place above you · not since 13 Feb 2026" — which is
      // about 38 characters into roughly 155 pixels, so it arrived on screen
      // as "One place above you · not sinc…". Two facts truncated into one and
      // a half is worse than either on its own.
      //
      // So: how long it has been, when that is the notable thing, and where
      // they sit otherwise. Somebody you played last week does not need
      // telling when; somebody you have not seen since February does.
      const monthYear = (ts: number) => {
        try { return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "long", year: "numeric" }).format(new Date(ts)); }
        catch { return formatMatchDate(ts); }
      };
      return scored.map(({ p, places, since }) => {
        const where = officialRanks[p.id] < myRank
          ? places === 1 ? "One place above you" : places + " places above you"
          : places === 1 ? "One place below you" : places + " places below you";
        const reason = since === null ? "You have never played"
          : since >= 60 ? "Last played " + monthYear(lastPlayedWith[p.id])
          : where;
        return { player: p, reason };
      });
    })();

    // Head to head on the booked match, from your side.
    const h2hLine = (oppId: string): string | null => {
      const between = played.filter((m) => (m.p1 === oppId || m.p2 === oppId));
      if (!between.length) return null;
      let w = 0, d = 0, l = 0;
      between.forEach((m) => { if (m.winner === "draw") d++; else if (m.winner === iAm(m)) w++; else l++; });
      const them = players.find((p) => p.id === oppId);
      const head = w > l ? "You lead " : l > w ? (them?.name || "They") + " leads " : "Level at ";
      const last = between.reduce((a, b) => (a.date > b.date ? a : b));
      const lastBit = last.winner === "draw" ? null
        : last.winner === iAm(last) ? " · you won the last one"
        : " · they won the last one";
      return head + w + "–" + d + "–" + l + (lastBit || "");
    };

    const focus = {
      daysSince,
      waiting: Math.max(0, players.filter((p) => !p.inactive && p.id !== meId).length),
      lastMatch,
      week: {
        range: weekMatches.length
          ? rangeText(spans[0].from, spans[0].from + 6 * 86400000)
          : "",
        w: week.w,
        l: week.l,
        opponents: week.opponents,
        results: weekMatches.map((m) => (m.winner === "draw" ? "D" : m.winner === iAm(m) ? "W" : "L") as "W" | "D" | "L"),
      },
      suggestions,
      nextUp: bookedNext ? {
        opponent: nextUp.opponent,
        when: bookedNext.booked,
        venue: (() => { const v = (bookedNext as any).venue; return typeof v === "string" ? v : venueLabel(v) || null; })(),
        h2h: h2hLine(bookedNext.p1 === meId ? bookedNext.p2 : bookedNext.p1),
      } : null,
    };

    return { standing, pending, nextUp, periods, awaitingResult, focus };
  })();
  const profilePlayer = players.find((p) => p.id === profileId);
  const matchDetailMatch = matches.find((m) => m.id === matchDetailId);
  const legacyPlayer = players.find((p) => p.id === legacyId);
  // Season honours (core/seasonHonours.ts): Player of the Season and each
  // division's winner, for every ended season, worked out from the results
  // when a profile asks — never stored, so nothing needs an admin and a
  // corrected result corrects the honour.
  const seasonHonoursOf = (pid: string) => seasonHonours({
    players, matches, seasons: seasonsState.seasons, competitions: comps.competitions, entries: comps.pairs,
    resultsOf: (c) => c.kind === "doubles"
      ? doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).results
      : singlesCompetitionView(c.id, comps.pairs, fixtures, matches).results,
    minGames: SEASON_RANK_GAMES,
  }).filter((h) => h.playerId === pid);
  const shared = { seasonHonoursOf, players, elo, wdl, form, deltas, ratingBefore, matches, nameOf, ranked, showElo: true, onOpen: openProfile, fixtures, group, groups, meId, myAuthId, onMessage: (authId: string) => { setMsgWith(authId); setProfileId(null); setTab("messages"); }, onOpenMatches: (pid: string, m: MatchesMode) => { setMatchesFor(pid); setMatchesMode(m); setProfileId(null); setTab("matches"); }, onProposeEdit: proposeEdit, onOpenMatch: setMatchDetailId, onCompare: (a: string, b: string) => { setH2hReturn({ tab, profileId }); setCompareFrom(a); setCompareWith(b); setProfileId(null); setTab("h2h"); },
    // Challenge from a profile opens ChallengeSheet over it (When, how long,
    // Where, Send) — no trip to Fixtures (Sam, 2026-10-25).
    onChallenge: (pid: string) => setChallengeSheet(pid) };
  // Home brings its own header — a greeting and a league name, not a page
  // title — so the shared one sits this tab out rather than stacking two.
  // ---------------------------------------------------------- doubles Home
  //
  // The twin of homeData, from core/doubles/home.ts, drawn with the same
  // StandingHero, HomeFocus and roundup card. Everything is doubles-only and
  // confirmed-only, the doubles rule, so nothing here can disagree with the
  // doubles table.
  const homeDoubles = !!doublesEnabled && sport === "doubles" && !personal && tab === "home";
  const dHome = homeDoubles && meId ? doublesHome(doubles.matches, players, meId, doubles.fixtures as any) : null;
  const pairFull = (ids: Array<string | null>) =>
    ids.map((id) => { if (id == null) return "partner"; const p = players.find((x) => x.id === id); return p ? fullNameOf(p) : "?"; }).join(" & ");
  const firstOf = (id: string | null) => (id == null ? "partner" : (players.find((x) => x.id === id)?.name || "?"));
  const monthYearOf = (t: number) => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "long", year: "numeric" }).format(new Date(t)); } catch { return formatMatchDate(t); } };
  const doublesStanding: any = dHome?.standing ? {
    rank: dHome.standing.rank ?? 0,
    rating: dHome.standing.rating,
    unit: "DOUBLES ELO · ALL TIME",
    movement: dHome.standing.movement,
    form: dHome.standing.form,
    standings: [{
      scope: (group?.name || leagueName || "Club") + " · Doubles",
      rank: dHome.standing.rank,
      // Under five doubles the table gives a dash, so the card does too.
      note: dHome.standing.rank == null ? `${dHome.standing.played} of 5 played` : null,
      rating: dHome.standing.rating,
      unit: "DOUBLES ELO · ALL TIME",
      movement: dHome.standing.movement,
      form: dHome.standing.form,
    }],
  } : null;
  const doublesFocus: any = dHome ? {
    daysSince: dHome.daysSince,
    waiting: Math.max(0, players.filter((p) => !p.inactive && p.id !== meId).length),
    lastMatch: dHome.lastMatch ? { opponent: pairFull(dHome.lastMatch.opponents), outcome: dHome.lastMatch.outcome, date: dHome.lastMatch.date } : null,
    week: {
      range: dHome.periods[0].matches.length ? rangeText(dHome.periods[0].from, dHome.periods[0].from + 6 * 86400000) : "",
      w: dHome.periods[0].w,
      l: dHome.periods[0].l,
      opponents: dHome.periods[0].opponents,
      results: dHome.periods[0].results,
    },
    suggestions: dHome.suggestions.map((sg) => ({
      player: players.find((p) => p.id === sg.id),
      reason: sg.reason === "never" ? "You have never shared a court"
        : sg.reason === "since" ? "Last played " + monthYearOf(sg.lastTs as number)
        : "Close to you in doubles",
    })).filter((x) => x.player),
    nextUp: dHome.nextUp ? {
      opponent: pairFull(dHome.nextUp.opponents),
      when: dHome.nextUp.booked,
      h2h: `With ${firstOf(dHome.nextUp.partner)} · ${dHome.nextUp.winChance}% to win`,
    } : null,
    onBook: () => setTab("fixtures"),
    onOpenPlayer: openProfile,
  } : null;

  // Rename and End for any division (Sam, 2026-10-24: "2026 Rewind –
  // Division 1", and end Division Everyone). Ending marks it finished, which
  // takes it off the Divisions tab, and voids the matches it still had to
  // play so they leave Fixtures; its results and table are kept.
  const withDivisionNaming = (m: DivisionManage): DivisionManage => ({
    ...m,
    onRename: async (c, name) => {
      await renameCompetition(c.id, name);
      await comps.reload();
      return "Renamed.";
    },
    onEnd: async (c) => {
      if (c.kind === "doubles") {
        for (const f of doubles.fixtures.filter((f: any) => f.competitionId === c.id && !f.done && !f.outcome)) await doubles.setTie(f.id, { outcome: "void" });
      } else {
        const open = (gdata.fixtures || []).filter((f: any) => f.competitionId === c.id && !f.done && !f.outcome);
        if (open.length) {
          const ids = new Set(open.map((f: any) => f.id));
          const ok = await saveData({ ...gdata, fixtures: (gdata.fixtures || []).map((f: any) => (ids.has(f.id) ? { ...f, outcome: "void" } : f)) });
          if (!ok) throw new Error("Couldn't close its matches. Nothing was ended.");
        }
      }
      await finishCompetition(c.id, true);
      comps.statusChanged(c.id, "finished");
      flash("Ended " + c.name);
    },
  });
  // The club as a venue: where a booking or challenge defaults to.
  const clubVenue = !personal && !isFriendlyLeague(gid) ? { name: group?.name || leagueName || "Club", place: clubPlace?.location ?? null, lat: clubPlace?.lat ?? null, lng: clubPlace?.lng ?? null, club: true } : null;
  const feed = <History mode={tab === "fixtures" ? "fixtures" : "feed"} posts={posts} onPost={addPost} onRemovePost={removePost} matches={matches} players={players} elo={elo} nameOf={nameOf} meId={meId} groupName={group?.name} fixtures={fixtures} onGenerate={generateFixtures} onClearFixtures={clearFixtures} onResolveFixture={resolveFixture} onBookFixture={bookFixture} onAddFixture={addFixture} onRemoveFixture={removeFixture} onCreatePlayer={addPlayer} challengeWith={challengeWith} onConfirm={confirmMatch} onDispute={disputeMatch} onDelete={removeResult} canEditMatches={canManageMatches} onEditMatch={editMatch} onAdminCorrect={canManageMatches ? adminCorrect : undefined} onApproveEdit={approveEdit} onRejectEdit={rejectEdit} onAgreeDelete={agreeDelete} onCancelDelete={cancelDeleteRequest} onOpenMatch={setMatchDetailId} onOpenProfile={openProfile} wdl={wdl} leagueId={gid} friendly={isFriendlyLeague(gid)} onNudge={nudgeMatch} doublesMatches={!!doublesEnabled && !personal ? doubles.matches : undefined} fixtureLabel={compLabelFor} fixtureNoDraw={compNoDraw} onOpenDoubles={setEditDoublesId} onMessage={(authId: string) => { setMsgWith(authId); setTab("messages"); }}
    homeVenue={clubVenue}
    doublesMode={tab === "home" && homeDoubles}
    doublesRoundup={homeDoubles && dHome ? <DoublesRoundup matches={doubles.matches} players={players} home={dHome} /> : null} />;
  const main = tab === "ladder" || tab === "add" || tab === "fixtures" || tab === "profile";
  // Your circle: you, plus everyone you've personally faced. Handed to the
  // ordinary LeagueHome as its player list, which is all it takes to make a
  // personal league behave like any other one — computeStats only counts a
  // match when it has both players, so filtering the roster scopes the
  // results for free, and every control (year, Active/Non-active, ranking
  // mode, Legacy) keeps working untouched.
  const myCirclePlayers = (() => {
    const ids = new Set<string>(meId ? [meId] : []);
    (matches || []).forEach((m: any) => {
      if (m.p1 === meId) ids.add(m.p2);
      else if (m.p2 === meId) ids.add(m.p1);
    });
    return (players || []).filter((p: any) => ids.has(p.id));
  })();
  // No name, no season, no join code — a league you never had to create.
  const personalGroup = { name: "Everyone I've played" };
  // Club night mixer's door, on Fixtures in both modes — styled as the
  // ladder's closed card so the two read as one list. From singles it
  // switches to doubles first, since mixer games are doubles.
  // ONE top row on every tab, Home included — Sam, 2026-10-24: "everything
  // moves and changes when selecting the tabs; would it look better if the
  // top and messages etc all stayed in one place?" Mark and club on the
  // left, search / messages / bell / menu on the right; only the title
  // under it changes. The theme picker moved into the menu (set-and-forget).
  const topRow = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        {/* Hidden on a laptop, where the sidebar carries the mark. */}
        <span className="sw-toprow-mark"><RallyMark title="Southwood" /></span>
        <button onClick={() => setGroupSheet(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, background: PANEL, border: "none", borderRadius: 18, padding: "0 12px", cursor: "pointer", color: BALL, fontFamily: body, fontWeight: 600, fontSize: 15, minWidth: 0 }}>
          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{personal ? "Everyone I've played" : (group?.name || "Club")}</span> <ChevronDown size={13} style={{ flexShrink: 0 }} />
        </button>
      </div>
              <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                {/* Finding somebody is a top-level thing to want, and until
                    now the only way to reach a person was to already share a
                    league with them. */}
                <button onClick={() => setSearchOpen(true)} aria-label="Find a player" style={{ background: FEED_RAISED, border: "none", borderRadius: 999, width: 38, height: 38, display: "grid", placeItems: "center", flexShrink: 0, color: FEED_TEXT_MID, cursor: "pointer" }}>
                  <Search size={18} strokeWidth={2} />
                </button>
                <button onClick={() => { setMsgWith(null); setTab("messages"); }} aria-label={unreadMsgs > 0 ? `Messages, ${unreadMsgs} unread` : "Messages"} style={{ position: "relative", background: FEED_RAISED, border: "none", borderRadius: 999, width: 38, height: 38, cursor: "pointer", display: "grid", placeItems: "center", flexShrink: 0, overflow: "visible" }}>
                  <MessageRobins count={unreadMsgs} />
                </button>
                <div style={{ background: FEED_RAISED, borderRadius: 999, width: 38, height: 38, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <NotificationBell meId={meId} leagueId={leagueId} organiser={!!canManageMatches} players={players} matches={matches} posts={posts} nameOf={nameOf} onOpenMatch={setMatchDetailId} onGoFriends={() => setTab("friends")} onGoAdmin={() => setTab("clubadmin")} recap={recapNote} onOpenRecap={() => setRecapOpen(true)} />
                </div>
                {(
                  <button onClick={() => setMenuOpen(true)} aria-label="Menu" style={{ background: PANEL, border: "none", borderRadius: 999, width: 36, height: 36, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3.5, flexShrink: 0 }}>
                    {[0, 1, 2].map((i) => <span key={i} style={{ display: "block", width: 17, height: 2, background: BALL, borderRadius: 2 }} />)}
                  </button>
                )}
              </div>
    </div>
  );
  const mixerRow = doublesEnabled && !personal ? (
    <SurfaceCard radius={18} pad="0" style={{ marginBottom: 14 }}>
      <button onClick={() => { setSport("doubles"); setMixerOpen(true); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: "none", border: "none", padding: "16px", cursor: "pointer", textAlign: "left" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: body, fontWeight: 600, fontSize: 18, color: FEED_TEXT_HI }}>Club night mixer</div>
          <div style={{ fontFamily: body, fontSize: 13, color: FEED_TEXT_MID, lineHeight: 1.5, marginTop: 2 }}>Doubles · tick who&apos;s here, get tonight&apos;s courts</div>
        </div>
        <ChevronRight size={18} color={FEED_TEXT_MID} />
      </button>
    </SurfaceCard>
  ) : null;

  return (
    <div style={wrap}>
      <div ref={screenRef} className={"sw-main" + (tab === "home" ? " sw-wide" : "") + (besideTable ? " sw-split" : "")} style={{ maxWidth: 620, margin: "0 auto", padding: "22px 16px 110px" }}>
        {main && (
          <header style={{ marginBottom: 18 }}>
            {topRow}
            <h1 style={{ fontFamily: display, fontWeight: 700, color: CHALK, margin: "12px 0 0", fontSize: 34, lineHeight: 1.05, textTransform: "uppercase", letterSpacing: "-0.5px", minWidth: 0 }}>
              {tab === "ladder" ? "Table" : tab === "add" ? "Add result" : tab === "fixtures" ? "Fixtures" : "Profile"}
            </h1>
          </header>
        )}

        {/* The switch only exists when the league has doubles on. With the
            flag off these two lines render nothing and the screens below are
            byte-for-byte what they were. */}
        {(tab === "ladder" || tab === "add" || tab === "profile" || tab === "fixtures") && !!doublesEnabled && !personal && (
          // A gap under it: the Global table button and the league pill sat
          // flush against the switch and read as touching it (Sam, 27 Sep).
          <div style={{ marginBottom: 14 }}>
            <ModeSwitch mode={sport} onMode={setSport} />
          </div>
        )}
        {tab === "ladder" && !personal && pendingForMe > 0 && <button onClick={() => setTab("home")} style={{ width: "100%", background: PANEL, border: "1px solid " + BALL, borderRadius: 14, padding: "12px 14px", marginBottom: 14, cursor: "pointer", color: BALL, fontFamily: body, fontSize: 14, fontWeight: 600, textAlign: "left" }}>{pendingForMe} result{pendingForMe > 1 ? "s" : ""} waiting for you to agree →</button>}
        {tab === "ladder" && <button onClick={() => setTab("global")} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", background: PANEL, border: "none", borderRadius: 14, padding: "12px 14px", marginBottom: 14, cursor: "pointer", textAlign: "left" }}><Globe size={18} /><span style={{ flex: 1 }}><span style={{ display: "block", fontFamily: body, fontWeight: 600, fontSize: 14, color: CHALK }}>Global table</span><span style={{ display: "block", fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID, marginTop: 1 }}>Everyone you&apos;ve played, ranked on their own record</span></span><ChevronRight size={16} color={BALL} strokeWidth={2} style={{ flexShrink: 0 }} /></button>}
        {tab === "ladder" && (
          <div style={{ ...segmentTrack, marginBottom: 14 }}>
            <button onClick={() => setTableMode("standings")} style={segmentOption(tableView === "standings")}>Standings</button>
            {/* Only when there is a division to show: an empty tab is a
                question nobody asked. */}
            {divisionsTab && <button onClick={() => setTableMode("divisions")} style={segmentOption(tableView === "divisions")}>Divisions</button>}
            <button onClick={() => setTableMode("compare")} style={segmentOption(tableMode === "compare")}>Compare</button>
          </div>
        )}
        {tab === "ladder" && tableView === "divisions" && divisionComps.length === 0 && (
          <SurfaceCard radius={16} pad="16px">
            <div style={{ fontFamily: body, fontWeight: 600, fontSize: 18, color: FEED_TEXT_HI }}>No divisions yet</div>
            <div style={{ fontFamily: body, fontSize: 13, color: FEED_TEXT_MID, lineHeight: 1.5, marginTop: 6 }}>
              A division is a League competition — call them Division 1, Division 2 and so on. Each one shows here as its own
              table, like the football. Put them in a season to give the matches play-by dates.
            </div>
            <button
              onClick={startDivision}
              style={{ marginTop: 12, background: FEED_LIME, color: FEED_LIME_INK, border: "none", borderRadius: 999, padding: "10px 16px", fontFamily: body, fontWeight: 600, fontSize: 14, cursor: "pointer" }}
            >
              Create a division
            </button>
          </SurfaceCard>
        )}
        {tab === "ladder" && tableView === "divisions" && divisionComps.length > 0 && planningNext && (() => {
          // Next season's divisions (core/promotion.ts): this season's tables,
          // top tier first, each as its finishing order of entry ids.
          const ordered = [...divisionComps].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
          const resultsOfComp = (c: any) => c.kind === "doubles"
            ? doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).results
            : singlesCompetitionView(c.id, comps.pairs, fixtures, matches).results;
          const standingsOf = (c: any) => leagueTable(comps.pairs.filter((p) => p.competitionId === c.id), resultsOfComp(c), c.pointsWin, c.pointsDraw).map((r) => r.pairId);
          const labelOf = (eid: string) => {
            const e = comps.pairs.find((x) => x.id === eid);
            if (!e) return "?";
            const one = (pid: string | null) => fullNameOf(players.find((p: any) => p.id === pid));
            return e.p2 ? one(e.p1) + " & " + one(e.p2) : one(e.p1);
          };
          const create = async (plan: ProposedDivision[], seasonId: string) => {
            const kind = showDoubles ? "doubles" : "singles";
            const freshSingles: any[] = [];
            for (let i = 0; i < plan.length; i++) {
              const old: any = ordered[i];
              const rows = plan[i].players.map((eid) => { const e = comps.pairs.find((x) => x.id === eid)!; return { p1: e.p1, p2: e.p2 ?? null }; });
              if (rows.length < 2) continue;
              const spec = { name: old.name, format: "league" as const, legs: old.legs, pointsWin: old.pointsWin, pointsDraw: old.pointsDraw, seasonId };
              const r = await createCompetition(leagueId, { ...spec, kind, createdBy: meId || null }, rows,
                (ps) => withSeasonDeadlines({ ...spec, createdAt: Date.now() }, ps.length)(roundRobin(ps.map((p) => p.id), old.legs)));
              comps.added(r.competition, r.pairs);
              if (kind === "doubles") doubles.addFixtures(r.fixtures);
              else {
                // Collected and saved once: saveData diffs against the league
                // as this render saw it, so a save per division would undo the
                // one before it.
                const p1Of = new Map(r.pairs.map((e) => [e.id, e.p1]));
                freshSingles.push(...r.ties.map((t) => ({ id: uid(), p1: p1Of.get(t.pairA), p2: p1Of.get(t.pairB), done: false, booked: null, competitionId: r.competition.id, round: t.round, ...(t.playBy ? { playBy: t.playBy } : {}) })));
              }
            }
            if (freshSingles.length) {
              const ok = await saveData({ ...gdata, fixtures: [...(gdata.fixtures || []), ...freshSingles] });
              if (ok === false) throw new Error("The divisions were made but their matches didn't save — open each one and press Draw.");
            }
            for (const old of ordered) { await finishCompetition(old.id, true); comps.statusChanged(old.id, "finished"); }
            setPlanningNext(false);
            flash("Next season's divisions are ready");
          };
          return (
            <PlanNextSeason
              divisions={ordered.map((c) => ({ name: c.name, standings: standingsOf(c) }))}
              labelOf={labelOf}
              seasons={seasonsState.seasons}
              currentSeasonIds={ordered.map((c: any) => c.seasonId)}
              onConfirm={create}
              onClose={() => setPlanningNext(false)}
            />
          );
        })()}
        {tab === "ladder" && tableView === "divisions" && divisionComps.length > 0 && !planningNext && (
          <Divisions
            kind={showDoubles ? "doubles" : "singles"}
            vsOf={showDoubles ? undefined : singlesVsOf}
            competitions={divisionComps}
            entries={comps.pairs}
            players={players}
            meId={meId}
            resultsOf={(c) => showDoubles
              ? doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).results
              : singlesCompetitionView(c.id, comps.pairs, fixtures, matches).results}
            remainingOf={(c) => showDoubles
              ? doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).remaining
              : singlesCompetitionView(c.id, comps.pairs, fixtures, matches).remaining}
            oddsOf={(c) => {
              const mine = comps.pairs.filter((e) => e.competitionId === c.id);
              if (showDoubles) {
                const v = doublesCompetitionView(c.id, doubles.fixtures, doubles.matches);
                const el = (id: string | null) => (id && doubles.stats?.elo?.[id]) || 1500;
                const byEntry = new Map(mine.map((e) => [e.id, e]));
                return {
                  open: v.unplayed.filter((f: any) => f.pairA && f.pairB).map((f: any) => [f.pairA, f.pairB] as [string, string]),
                  rating: (eid) => { const e = byEntry.get(eid); return e ? (el(e.p1) + el(e.p2)) / 2 : 1500; },
                };
              }
              const entryOf = new Map(mine.map((e) => [e.p1, e.id]));
              const p1Of = new Map(mine.map((e) => [e.id, e.p1]));
              return {
                open: singlesCompetitionView(c.id, comps.pairs, fixtures, matches).unplayed
                  .map((f: any) => [entryOf.get(f.p1), entryOf.get(f.p2)])
                  .filter((x: any) => x[0] && x[1]) as Array<[string, string]>,
                // Not played yet: their level's starting point, never a
                // made-up 1500 (Connor Truman, Beginner, no games, read 88%).
                rating: (eid) => { const id = p1Of.get(eid) as string; return glickoAll.rating[id] ?? glickoSeed(players.find((p) => p.id === id)).rating; },
                rd: (eid) => { const id = p1Of.get(eid) as string; return glickoAll.rd[id] ?? glickoSeed(players.find((p) => p.id === id)).rd; },
              };
            }}
            onOpenPlayer={openProfile}
            onAdd={leagueRole === "owner" || leagueRole === "editor" ? startDivision : undefined}
            onPlanNext={leagueRole === "owner" || leagueRole === "editor" ? () => setPlanningNext(true) : undefined}
            datesOf={(c) => divisionDates(c, seasonsState.seasons.find((x) => x.id === c.seasonId))}
            manage={leagueRole === "owner" || leagueRole === "editor" ? withDivisionNaming((showDoubles ? {
              onDelete: async (c) => { await deleteCompetition(c.id); comps.removed(c.id); flash("Deleted " + c.name); },
              // Doubles: the dates and the deadlines on matches still to play.
              onDates: async (c, startsOn, endsOn) => {
                await setCompetitionDates(c.id, startsOn, endsOn);
                const end = divisionDates({ startsOn, endsOn }, seasonsState.seasons.find((x) => x.id === c.seasonId)).endsOn;
                for (const f of doubles.fixtures.filter((f: any) => f.competitionId === c.id && !f.done && !f.outcome && f.playBy !== end)) await doubles.setTie(f.id, { playBy: end });
                await comps.reload();
                return "Dates saved.";
              },
            } : {
              // Its own dates (Sam, 2026-10-23: "started a month ago"). Results
              // now outside them come off this table, matches still to play are
              // due by the new end, and the division is filled again from inside
              // the new dates — one save for all of it.
              onDates: async (c, startsOn, endsOn) => {
                await setCompetitionDates(c.id, startsOn, endsOn);
                const d = divisionDates({ startsOn, endsOn }, seasonsState.seasons.find((x) => x.id === c.seasonId));
                const from = d.startsOn ? londonDayStart(d.startsOn) : -Infinity;
                const to = d.endsOn ? londonDayStart(d.endsOn) + 86400000 - 1 : Date.now();
                const all = gdata.fixtures || [];
                const mine = all.filter((f: any) => f.competitionId === c.id);
                const reopen = new Set(tiesOutsideWindow(mine, gdata.matches || [], { from, to }));
                const reopened = all.map((f: any) => (reopen.has(f.id) ? { ...f, done: false, winner: undefined, matchId: undefined } : f));
                // Only this division's own results are "used": the same match can
                // count in each division both players are in, and a match that
                // settled a booked fixture still counts here (see onFill).
                const used = new Set<string>(reopened.filter((f: any) => f.competitionId === c.id && f.matchId).map((f: any) => f.matchId));
                const picks = backfillTies(reopened.filter((f: any) => f.competitionId === c.id), gdata.matches || [], { from, to }, used);
                const byTie = new Map(picks.map((x) => [x.tieId, x.match]));
                const next = reopened.map((f: any) => {
                  if (byTie.has(f.id)) return settleTie(f, byTie.get(f.id) as any);
                  if (f.competitionId === c.id && !f.done && !f.outcome && d.endsOn && f.playBy !== d.endsOn) return { ...f, playBy: d.endsOn };
                  return f;
                });
                if (next.some((f: any, i: number) => f !== all[i])) {
                  const ok = await saveData({ ...gdata, fixtures: next });
                  if (ok === false) throw new Error("The dates saved, but the matches didn't update. Try Fill from results.");
                }
                await comps.reload();
                const bits = ["Dates saved."];
                if (reopen.size) bits.push(`${reopen.size} ${reopen.size === 1 ? "result" : "results"} outside them came off.`);
                if (picks.length) bits.push(`${picks.length} filled in from inside them.`);
                return bits.join(" ");
              },
              // A late joiner: on the table at 0, with a match against everyone
              // (twice if the division plays twice), due by the season's end.
              onAdd: async (c, playerId) => {
                const es = comps.pairs.filter((p) => p.competitionId === c.id);
                const seed = es.reduce((m, e) => Math.max(m, e.seed), 0) + 1;
                const entry = await addCompetitionEntry(c.id, playerId, seed);
                const mine = (fixtures || []).filter((f: any) => f.competitionId === c.id);
                const top = mine.reduce((m: number, f: any) => Math.max(m, f.round ?? 0), 0);
                const end = divisionDates(c, seasonsState.seasons.find((x) => x.id === c.seasonId)).endsOn;
                const ties: Tie[] = [];
                for (let leg = 1; leg <= (c.legs || 1); leg++) for (const e of es) ties.push({ round: top + leg, pairA: entry.id, pairB: e.id, ...(end ? { playBy: end } : {}) });
                const ok = await addSinglesTies(c.id, ties, [...es, entry]);
                await comps.reload();
                if (ok === false) throw new Error("Added, but their matches didn't save. Try again from the competition's Draw.");
              },
              // Withdrawn: their unplayed matches go; their played results stay
              // as matches (ratings keep them) but no longer score in this table.
              onRemove: async (c, entry) => {
                const keep = (gdata.fixtures || []).filter((f: any) => !(f.competitionId === c.id && !f.done && !f.outcome && (f.p1 === entry.p1 || f.p2 === entry.p1)));
                if (keep.length !== (gdata.fixtures || []).length) {
                  const ok = await saveData({ ...gdata, fixtures: keep });
                  if (ok === false) throw new Error("Their matches couldn't be removed — only an organiser can.");
                }
                await removeCompetitionEntry(entry.id);
                await comps.reload();
              },
              // Matches already played this season settle the ties still open,
              // earliest first (core/backfill.ts) — one save for all of them.
              onFill: async (c) => {
                const d = divisionDates(c, seasonsState.seasons.find((x) => x.id === c.seasonId));
                if (!d.startsOn) throw new Error("Give this division a start date first (Dates, above), so there's a window to fill from.");
                const from = londonDayStart(d.startsOn);
                const to = d.endsOn ? londonDayStart(d.endsOn) + 86400000 - 1 : Date.now();
                const all = gdata.fixtures || [];
                // Used means used IN THIS DIVISION. It was every fixture in the
                // club, so a match that had settled a booked fixture, or a tie in
                // another division, could never fill one here — Sam's 15 Oct loss
                // to Zaach sat outside Division Everyone with ties still open.
                const used = new Set<string>(all.filter((f: any) => f.competitionId === c.id && f.matchId).map((f: any) => f.matchId));
                const picks = backfillTies(all.filter((f: any) => f.competitionId === c.id), gdata.matches || [], { from, to }, used);
                if (!picks.length) return 0;
                const byTie = new Map(picks.map((x) => [x.tieId, x.match]));
                const ok = await saveData({ ...gdata, fixtures: all.map((f: any) => (byTie.has(f.id) ? settleTie(f, byTie.get(f.id) as any) : f)) });
                if (ok === false) throw new Error("That didn't save — only an organiser can fill a division.");
                return picks.length;
              },
              onDelete: async (c) => {
                await deleteCompetition(c.id);
                comps.removed(c.id);
                setGdata((g: any) => ({ ...g, fixtures: (g.fixtures || []).filter((f: any) => f.competitionId !== c.id) }));
                flash("Deleted " + c.name);
              },
            })) : undefined}
          />
        )}
        {/* Doubles compares two PAIRS; singles stays exactly as it was. */}
        {tab === "ladder" && tableMode === "compare" && showDoubles && !personal && (
          <DoublesCompare players={players} matches={doubles.matches} meId={meId} onOpen={openProfile} onCreatePlayer={addPlayer} />
        )}
        {tab === "ladder" && tableMode === "compare" && !(showDoubles && !personal) && <HeadToHead players={players} matches={matches} elo={elo} wdl={wdl} nameOf={nameOf} onOpen={openProfile} onCreatePlayer={addPlayer} initialA={meId} initialB={compareWith} />}
        {tab === "ladder" && tableView === "standings" && showDoubles && !personal && (
          doubles.unavailable
            ? <div style={{ margin: "14px 16px 0", padding: 22, borderRadius: 26, background: PANEL, fontFamily: body, fontSize: 15, color: FEED_TEXT_MID, lineHeight: 1.5 }}>
                {/* States what happened, not why. The read failed; the cause
                    might be the migration, might be the network, might be a
                    league id this build made up. Naming one of those as THE
                    reason is a guess presented as a diagnosis. */}
                Couldn&apos;t load doubles for this league just now.
              </div>
            : <DoublesStandings players={players} matches={doubles.matches} meId={meId} onOpen={openProfile} />
        )}
        {tab === "ladder" && tableView === "standings" && !showDoubles && <LeagueHome players={personal ? myCirclePlayers : players} matches={matches} group={personal ? personalGroup : group} fixtures={personal ? [] : fixtures} mode={rankingMode} onMode={setMode} onOpen={openProfile} onCompare={(id: string) => { setCompareWith(id); setTableMode("compare"); }} onOpenLegacy={setLegacyId} meId={meId} movement={(!rankingMode || rankingMode === "overall" || rankingMode === "official") ? movement : undefined} onGoGlobal={() => setTab("global")} requireSetup={personal ? false : group?.requireSetup} nameOf={nameOf} />}
        {tab === "add" && showDoubles && (
          <DoublesEntry
            players={players}
            history={doubles.matches}
            meId={meId}
            onCreatePlayer={addPlayer}
            onSave={async (m) => {
              try {
                await doubles.add({ ...m, enteredBy: meId });
                flash("Logged");
                setTab("home");
              } catch (e: any) {
                flash(e?.message || "Could not save that doubles match.");
              }
            }}
          />
        )}
        {leagueAsk && (
          <LeagueGamePrompt
            who={leagueAsk.match.p1 === meId || leagueAsk.match.p2 === meId
              ? "You and " + fullNameOf(players.find((p) => p.id === (leagueAsk.match.p1 === meId ? leagueAsk.match.p2 : leagueAsk.match.p1)))
              : fullNameOf(players.find((p) => p.id === leagueAsk.match.p1)) + " and " + fullNameOf(players.find((p) => p.id === leagueAsk.match.p2))}
            options={leagueAsk.options.map((o) => ({ tieId: o.tie.id, left: o.left, name: comps.competitions.find((c) => c.id === o.tie.competitionId)?.name || "league" }))}
            onChoose={(tieIds) => { const mt = leagueAsk.match; setLeagueAsk(null); void saveLogged(mt, tieIds); }}
          />
        )}
        {tab === "add" && !showDoubles && <LogResult players={players} matches={matches} elo={elo} meId={meId} onSave={(mt) => {
          // A short match never counts, so it is never offered to a table.
          const options = isShortMatch(mt) || isLegacy(mt) ? [] : leagueGameOptions(gdata.fixtures || [], comps.competitions, mt.p1, mt.p2, mt.winner === "draw");
          if (options.length) setLeagueAsk({ match: mt, options });
          else saveLogged(mt, []);
        }} onSaveMany={(arr) => { setMatches([...arr, ...matches]); flash("Added " + arr.length + " results"); setTab("ladder"); }} onCreatePlayer={addPlayer} onDeleteBetween={canManageMatches ? (a, b, year) => { deleteBetween(a, b, year); flash(year ? "Cleared " + year : "Cleared"); } : null} canLegacy organiser={!!canManageMatches} />}
        {/* Home's top row sits outside Home itself, in a <header>, so the
            screen-change fade (ui/Motion.tsx) leaves it still like on every
            other tab. */}
        {tab === "home" && <header>{topRow}</header>}
        {tab === "home" && (
          <Home
            seasonBanner={!personal && group?.season ? <SeasonBanner season={group.season} onOpen={() => setTab("ladder")} /> : undefined}
            // The switch replaces the old "swipe for doubles" carousel: Sam
            // wanted doubles as a whole second Home, like the other tabs, not
            // one card tucked behind the singles one.
            modeSwitch={!!doublesEnabled && !personal ? <ModeSwitch mode={sport} onMode={setSport} /> : undefined}
            header={{
              leagueName: personal ? "Everyone I've played" : (group?.name || "Club"),
              // One name for every greeting (Sam, 2026-11-01: "Samuel" on the
              // clubs page, "Sam" on Home): the account's display name, the
              // one the clubs page and the splash use; the club's player row
              // only if the account has none.
              greeting: greetingFor(displayName || players.find((p) => p.id === meId)?.name || ""),
              onPickLeague: () => setGroupSheet(true),
              topRow: <></>,
            }}
            standing={homeDoubles ? doublesStanding : homeData?.standing ? {
              ...homeData.standing,
              // This league first — it is the one you opened. The rest follow
              // in whatever order they loaded, which is global then the others.
              standings: [
                { scope: group?.name || "Your standing", ...homeData.standing },
                ...otherStandings,
              ],
            } : null}
            focus={homeDoubles ? doublesFocus : homeData?.focus ? { ...homeData.focus, onBook: () => setTab("fixtures"), onOpenPlayer: openProfile } : null}
            yearRecap={recapOn && myRecap ? <YearRecapCard recap={myRecap} open={recapOn.open} onOpen={() => setRecapOpen(true)} /> : undefined}
            whatsNew={newsSeen !== undefined && newsSeen !== RELEASE ? <WhatsNew onDismiss={closeWhatsNew} /> : null}
            // Re-picking your own level is the organisers' now (brief item 2),
            // so the card only appears where a pick is still yours to make:
            // no level yet, or you are an organiser.
            levelRecheck={newsSeen === RELEASE && levelAsked === false && meId && (canSetLevels || !players.find((p) => p.id === meId)?.level) ? (
              <LevelRecheck
                current={players.find((p) => p.id === meId)?.level || null}
                onPick={(cat, sub) => {
                  if (canSetLevels) setLevelFor(meId, { cat, sub }).catch(() => {});
                  else { setPlayers(players.map((p) => p.id === meId ? { ...p, level: { cat, sub } } : p)); flash("Level updated"); }
                  closeLevelRecheck();
                }}
                onDismiss={closeLevelRecheck}
              />
            ) : null}
            awaitingResult={homeDoubles ? undefined : homeData?.awaitingResult}
            onResolveFixture={(fixtureId, winner, score) => {
              const fx = (fixtures || []).find((f) => f.id === fixtureId);
              // No fixture means it has already gone — treat that as a
              // failure so the card keeps the score rather than clearing it.
              return fx ? resolveFixture(fx, winner, score) : Promise.resolve(false);
            }}
            onCancelFixture={removeFixture}
          >
            {feed}
          </Home>
        )}
        {tab === "fixtures" && !showDoubles && (personal ? feed : (
          <div style={{ marginTop: 14 }}>
            {SHOW_LADDER && competitionsEnabled && !comps.unavailable && !divisionPreset && (() => {
              // The singles ladder (core/ladder.ts). Its challenges are this
              // competition's fixtures, challenger as p1; the order is replayed
              // from them on every render, never stored.
              const ladderEntries = ladderComp ? comps.pairs.filter((p) => p.competitionId === ladderComp.id) : [];
              const ladderFixtures = ladderComp ? (fixtures || []).filter((f: any) => f.competitionId === ladderComp.id) : [];
              const byMatch = new Map(matches.map((m: any) => [m.id, m]));
              const challenges: LadderChallenge[] = ladderFixtures.map((f: any) => {
                const m: any = f.matchId ? byMatch.get(f.matchId) : null;
                let result: LadderChallenge["result"] = null;
                let at = f.playBy ? londonDayStart(f.playBy) : 0;
                if (f.outcome === "walkover_p1") result = "challenger";
                else if (f.outcome === "walkover_p2") result = "defender";
                else if (f.done && m && countsAsPlayed(m)) {
                  result = m.winner === "draw" ? "draw" : (m.winner === "p1" ? m.p1 : m.p2) === f.p1 ? "challenger" : "defender";
                  at = m.date || at;
                }
                return { id: f.id, challenger: f.p1, defender: f.p2, result, at, round: f.round ?? null, open: !f.done && !f.outcome };
              });
              // Who it would start with: everyone who has played in the last
              // year, top of the club's rating first.
              const startingOrder = (() => {
                const cutoff = Date.now() - 365 * 86400000;
                const recent = new Set<string>();
                matches.forEach((m: any) => { if (countsAsPlayed(m) && m.date >= cutoff) { recent.add(m.p1); recent.add(m.p2); } });
                // Established ratings first, then provisional ones: a single
                // win puts somebody on a high rating with a wide ±, and that
                // put Lloyd (one match) at the top of the first ladder.
                const g = computeGlicko(players, matches);
                return players.filter((p: any) => !p.inactive && recent.has(p.id) && g.rating[p.id] != null)
                  .sort((a: any, b: any) => (Number(g.provisional[a.id]) - Number(g.provisional[b.id])) || g.rating[b.id] - g.rating[a.id]).map((p: any) => p.id);
              })();
              const nextSeed = () => ladderEntries.reduce((m, e) => Math.max(m, e.seed), 0) + 1;
              return (
                <Ladder
                  ladder={ladderComp}
                  entries={ladderEntries}
                  challenges={challenges}
                  players={players}
                  meId={meId}
                  canManage={!!canManageMatches}
                  startingOrder={startingOrder}
                  onStart={async () => {
                    const r = await createCompetition(leagueId, { name: "Singles ladder", kind: "singles", format: "ladder", legs: 1, pointsWin: 3, pointsDraw: 1, createdBy: meId || null, seasonId: null },
                      startingOrder.map((id) => ({ p1: id, p2: null })), () => []);
                    comps.added(r.competition, r.pairs);
                    flash("Ladder started with " + r.pairs.length + " players");
                  }}
                  onChallenge={async (defender) => {
                    const mine = ladderEntries.find((e) => e.p1 === meId), theirs = ladderEntries.find((e) => e.p1 === defender);
                    if (!ladderComp || !mine || !theirs) throw new Error("One of you is no longer on the ladder.");
                    const round = ladderFixtures.reduce((m: number, f: any) => Math.max(m, f.round ?? 0), 0) + 1;
                    const ok = await addSinglesTies(ladderComp.id, [{ round, pairA: mine.id, pairB: theirs.id, playBy: addDays(londonDay(), LADDER_DAYS) }], ladderEntries);
                    if (ok === false) throw new Error("That challenge didn't save. Try again.");
                    flash("Challenge sent to " + (players.find((p: any) => p.id === defender)?.name || "them"));
                  }}
                  onJoin={async (playerId) => {
                    if (!ladderComp) return;
                    await addLadderEntry(ladderComp.id, playerId, nextSeed());
                    await comps.reload();
                  }}
                  onLeave={async (entryId) => { await removeLadderEntry(entryId); await comps.reload(); }}
                  onSettle={(id, outcome) => setSinglesTie(id, { outcome })}
                  onDelete={async () => {
                    if (!ladderComp) return;
                    await deleteCompetition(ladderComp.id);
                    comps.removed(ladderComp.id);
                    setGdata((g: any) => ({ ...g, fixtures: (g.fixtures || []).filter((f: any) => f.competitionId !== ladderComp.id) }));
                    flash("Ladder deleted");
                  }}
                  renderOpen={() => (
                    <FixturesPanel
                    onMessage={(authId: string) => { setMsgWith(authId); setTab("messages"); }}
                      fixtures={ladderFixtures}
                      players={players} elo={elo} matches={matches} nameOf={nameOf} meId={meId}
                      onResolve={resolveFixture} onBook={bookFixture} onRemoveFixture={removeFixture}
                      canManage={canManageMatches} hideBooking emptyText="No challenges on."
                      labelFor={(f: any) => "Ladder challenge" + playByNote(f)}
                    />
                  )}
                />
              );
            })()}
            {!divisionPreset && mixerRow}
            <Competitions
              kind="singles"
              vsOf={singlesVsOf}
              players={players}
              competitions={singlesComps}
              entries={comps.pairs}
              meId={meId}
              canManage={!!canManageMatches}
              unavailable={comps.unavailable || !competitionsEnabled}
              createSignal={singlesCreateSignal}
              createPreset={divisionPreset}
              onCreateClosed={() => { if (divisionPreset) { setDivisionPreset(null); if (divisionMade.current) { divisionMade.current = false; setTab("ladder"); setTableMode("divisions"); } } }}
              onCreatePlayer={addPlayer}
              seasons={seasonsState.seasons}
              clubName={group?.name || leagueName || "Club"}
              tieRowsOf={(c) => {
                const entryOf = new Map(comps.pairs.filter((p) => p.competitionId === c.id).map((p) => [p.p1, p.id]));
                return fixtures.filter((f: any) => f.competitionId === c.id).map((f: any) => ({
                  id: f.id, round: f.round ?? null, pairA: entryOf.get(f.p1) ?? null, pairB: entryOf.get(f.p2) ?? null,
                  done: !!f.done, playBy: f.playBy ?? null, outcome: f.outcome ?? null, woA: "walkover_p1", woB: "walkover_p2",
                }));
              }}
              remainingOf={(c) => singlesCompetitionView(c.id, comps.pairs, fixtures, matches).remaining}
              onSetTie={(_c, id, patch) => setSinglesTie(id, patch)}
              onCreate={async (c, entries) => {
                const r = await createCompetition(leagueId, { ...c, kind: "singles", createdBy: meId || null }, entries,
                  (es) => withSeasonDeadlines(c, es.length)(c.format === "league" ? roundRobin(es.map((e) => e.id), c.legs) : tiesReadyToDraw(knockoutBracket(es, []))));
                comps.added(r.competition, r.pairs); divisionMade.current = true;
                const ok = await addSinglesTies(r.competition.id, r.ties, r.pairs);
                flash(ok ? r.ties.length + " matches drawn" : "Created, but the matches didn't save — open it and press Draw");
                return r.competition.id;
              }}
              onDraw={async (c, ties) => {
                const es = comps.pairs.filter((p) => p.competitionId === c.id);
                const ok = await addSinglesTies(c.id, withSeasonDeadlines(c, es.length)(ties), es);
                // A refused save re-reads the league (saveData), so if someone
                // else drew it a moment ago, what is really there now shows.
                if (!ok) throw new Error("Couldn't draw that — it may already have been drawn.");
                flash(ties.length === 1 ? "Match drawn" : ties.length + " matches drawn");
              }}
              onDelete={async (c) => {
                await deleteCompetition(c.id);
                comps.removed(c.id);
                // The database took the ties with it (cascade); drop them here
                // without writing, since there is nothing left to delete.
                setGdata((g: any) => ({ ...g, fixtures: (g.fixtures || []).filter((f: any) => f.competitionId !== c.id) }));
                flash("Deleted " + c.name);
              }}
              onFinish={async (c, done) => { await finishCompetition(c.id, done); comps.statusChanged(c.id, done ? "finished" : "running"); }}
              tiesOf={(c) => singlesCompetitionView(c.id, comps.pairs, fixtures, matches).ties}
              resultsOf={(c) => singlesCompetitionView(c.id, comps.pairs, fixtures, matches).results}
              countsOf={(c) => singlesCompetitionView(c.id, comps.pairs, fixtures, matches).counts}
              renderFixtures={(c, label, knockout, emptyText) => (
                <FixturesPanel
                    onMessage={(authId: string) => { setMsgWith(authId); setTab("messages"); }}
                  // All of them: the panel lists the unplayed ones itself and
                  // counts the played ones for its "3 of 6 played" line.
                  fixtures={fixtures.filter((f: any) => f.competitionId === c.id)}
                  players={players} elo={elo} matches={matches} nameOf={nameOf} meId={meId}
                  onResolve={resolveFixture} onBook={bookFixture} onRemoveFixture={removeFixture}
                  canManage={canManageMatches} hideBooking emptyText={emptyText}
                  noDraw={() => knockout}
                  view="rounds" onOpenMatch={setMatchDetailId}
                  roundTitle={(r: number) => { const t = label(r).split(" · "); return t[t.length - 1]; }}
                />
              )}
            >
              {feed}
            </Competitions>
          </div>
        ))}
        {tab === "fixtures" && showDoubles && !personal && mixerOpen && (
          <div style={{ marginTop: 14 }}>
            <Mixer
              leagueId={leagueId}
              players={players}
              rating={(id) => doubles.stats?.elo?.[id] ?? 1500}
              onLog={(court) => new Promise<boolean>((resolve) => setMixerLog({ court, done: resolve }))}
              onBack={() => setMixerOpen(false)}
            />
          </div>
        )}
        {tab === "fixtures" && showDoubles && !personal && !mixerOpen && (
          <div style={{ marginTop: 14 }}>
            {mixerRow}
            <Competitions
              kind="doubles"
              players={players}
              competitions={doublesComps}
              entries={comps.pairs}
              meId={meId}
              canManage={!!canManageMatches}
              unavailable={comps.unavailable || !competitionsEnabled}
              createSignal={compCreateSignal}
              createPreset={divisionPreset}
              onCreateClosed={() => { if (divisionPreset) { setDivisionPreset(null); if (divisionMade.current) { divisionMade.current = false; setTab("ladder"); setTableMode("divisions"); } } }}
              onCreatePlayer={addPlayer}
              seasons={seasonsState.seasons}
              clubName={group?.name || leagueName || "Club"}
              tieRowsOf={(c) => doubles.fixtures.filter((f) => f.competitionId === c.id).map((f) => ({
                id: f.id, round: f.round, pairA: f.pairA, pairB: f.pairB, done: f.done,
                playBy: f.playBy ?? null, outcome: f.outcome ?? null, woA: "walkover_a", woB: "walkover_b",
              }))}
              remainingOf={(c) => doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).remaining}
              onSetTie={(_c, id, patch) => doubles.setTie(id, patch)}
              onCreate={async (c, entries) => {
                // League: the whole schedule now. Knockout: whatever the seeding
                // makes playable now; later rounds are drawn from results.
                const r = await createCompetition(leagueId, { ...c, kind: "doubles", createdBy: meId || null }, entries,
                  (ps) => withSeasonDeadlines(c, ps.length)(c.format === "league" ? roundRobin(ps.map((p) => p.id), c.legs) : tiesReadyToDraw(knockoutBracket(ps, []))));
                comps.added(r.competition, r.pairs); divisionMade.current = true;
                doubles.addFixtures(r.fixtures);
                flash(r.fixtures.length + " matches drawn");
                return r.competition.id;
              }}
              onDraw={async (c, ties) => {
                try {
                  const es = comps.pairs.filter((p) => p.competitionId === c.id);
                  doubles.addFixtures(await drawTies(leagueId, c.id, withSeasonDeadlines(c, es.length)(ties), es, meId || null));
                  flash(ties.length === 1 ? "Match drawn" : ties.length + " matches drawn");
                } catch (e) {
                  // Most likely somebody else drew it a moment ago (the unique
                  // index refused the duplicate). Show what is really there.
                  await doubles.reload();
                  throw e;
                }
              }}
              onDelete={async (c) => { await deleteCompetition(c.id); comps.removed(c.id); doubles.dropCompetitionFixtures(c.id); flash("Deleted " + c.name); }}
              onFinish={async (c, done) => { await finishCompetition(c.id, done); comps.statusChanged(c.id, done ? "finished" : "running"); }}
              tiesOf={(c) => doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).ties}
              resultsOf={(c) => doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).results}
              countsOf={(c) => doublesCompetitionView(c.id, doubles.fixtures, doubles.matches).counts}
              renderFixtures={(c, label, knockout, emptyText) => (
                <DoublesFixtures
                  players={players}
                  // Every tie, played or not: the rounds view lists both.
                  fixtures={doubles.fixtures.filter((f) => f.competitionId === c.id)}
                  stats={doubles.stats}
                  meId={meId}
                  canManage={!!canManageMatches}
                  unavailable={false}
                  hideBooking
                  emptyText={emptyText}
                  view="rounds" matches={doubles.matches} onOpenMatch={setEditDoublesId}
                  roundTitle={(r: number) => { const t = label(r).split(" · "); return t[t.length - 1]; }}
                  noDraw={() => knockout}
                  onCreatePlayer={addPlayer}
                  onBook={async () => { /* hidden inside a competition */ }}
                  onReschedule={doubles.reschedule}
                  onCancel={cancelDoublesFixture}
                  onComplete={async (f, m) => { await doubles.complete(f, { ...m, enteredBy: meId }); flash("Logged"); }}
                />
              )}
            >
              <DoublesFixtures
                players={players}
                fixtures={doubles.fixtures}
                stats={doubles.stats}
                meId={meId}
                canManage={!!canManageMatches}
                unavailable={doubles.fixturesUnavailable}
                onCreatePlayer={addPlayer}
                onBook={async (f) => { await doubles.book({ ...f, createdBy: meId || null }); flash("Booked"); }}
                onReschedule={doubles.reschedule}
                onCancel={cancelDoublesFixture}
                onComplete={async (f, m) => { await doubles.complete(f, { ...m, enteredBy: meId }); flash("Logged"); }}
                labelFor={compLabelFor}
                noDraw={compNoDraw}
                view="mine"
              />
            </Competitions>
          </div>
        )}
        {tab === "global" && <GlobalTable myAuthId={myAuthId} players={players} onOpenProfile={openProfile} onBack={() => setTab("ladder")} />}
        {/* Back to wherever you came from: the Table if a row sent you here,
            the profile menu otherwise. */}
        {tab === "h2h" && <SubHeader title="Compare" onBack={() => {
          // Back from a Rivals face returns to the profile it was opened on.
          if (h2hReturn) { const r = h2hReturn; setH2hReturn(null); setCompareFrom(null); setCompareWith(null); setTab(r.tab); setProfileId(r.profileId as any); return; }
          const from = compareWith ? "ladder" : "profile"; setCompareWith(null); setTab(from);
        }} />}
        {tab === "h2h" && <HeadToHead key={(compareFrom || meId) + ":" + (compareWith || "")} players={players} matches={matches} elo={elo} wdl={wdl} nameOf={nameOf} onOpen={openProfile} onCreatePlayer={addPlayer} initialA={compareFrom || meId} initialB={compareWith} />}
        {tab === "profile" && showDoubles && !personal && (
          doubles.unavailable
            ? <div style={{ margin: "14px 16px 0", padding: 22, borderRadius: 26, background: PANEL, fontFamily: body, fontSize: 15, color: FEED_TEXT_MID, lineHeight: 1.5 }}>
                Couldn&apos;t load doubles for this league just now.
              </div>
            : meId
              ? <DoublesProfile players={players} matches={doubles.matches} playerId={meId} leagueName={group?.name || leagueName || "Club"} onOpenProfile={openProfile} onOpenMatch={setEditDoublesId} />
              : null
        )}
        {tab === "profile" && !showDoubles && <ProfileScreen players={players} meId={meId} shared={shared} onSetMe={setMe} goH2H={() => setTab("h2h")} goEdit={() => setTab("myprofile")} goFriends={() => setTab("friends")} goQuality={() => { setMatchesFor(null); setMatchesMode("quality"); setTab("matches"); }} goHistory={() => { setMatchesFor(null); setMatchesMode("history"); setTab("matches"); }} />}
        {tab === "myprofile" && <SubHeader title="My profile" onBack={() => setTab("profile")} />}
        {tab === "myprofile" && <MyProfile players={players} meId={meId} setPlayers={setPlayers} flash={flash}
          canSetLevels={canSetLevels} onSetLevel={setLevelFor} onSetStart={canSetLevels ? setStartFor : undefined} onSetUtr={canSetLevels ? setUtrFor : undefined} friendly={isFriendlyLeague(gid)}
          pendingRequest={(levelRequests || []).find((r) => r.playerId === meId && r.status === "pending") || null}
          onAskLevel={levelRequests ? askForLevel : undefined}
          played={matches.filter((m: any) => m.p1 === meId || m.p2 === meId).length} />}
        {tab === "settings" && <SubHeader title={canManageMatches || isFriendlyLeague(gid) ? "Run your club" : "Club"} onBack={() => setTab("profile")} />}
        {tab === "settings" && (
          <LeagueHub
            group={group} updateGroup={updateGroup} players={players} setPlayers={setPlayers} matches={matches}
            seasonsState={seasonsState} onStartSeason={startSeason} onEditSeason={editSeason} onEndSeason={endSeasonNow}
            fixtures={fixtures} onGenerate={generateFixtures} onClearFixtures={clearFixtures} onAddFixture={addFixture} onRemoveFixture={removeFixture}
            onRemovePlayer={removePlayer} onClearResults={() => { setMatches([]); flash("Results cleared"); }}
            onImportResults={(np: any[], nm: any[]) => saveData({ ...gdata, players: [...gdata.players, ...np], matches: [...nm, ...gdata.matches] })}
            flash={flash} meId={meId} leagueId={gid} displayName={displayName} leagueJoinCode={leagueJoinCode}
            canManage={canManageMatches || isFriendlyLeague(gid)}
            isCreator={!!myAuthId && !!leagueCreatedBy && myAuthId === leagueCreatedBy}
            doublesEnabled={!!doublesEnabled} competitionsEnabled={!!competitionsEnabled}
            hasCompetition={comps.competitions.length > 0}
            onSetFlags={async (patch: any) => {
              // Optimistic: the switch flips first; every flag is a boolean
              // flipped from its current value, so undoing is flipping back.
              onLeagueFlags?.(patch);
              try { await setLeagueFlags(leagueId, patch); }
              catch (e) { onLeagueFlags?.(Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, typeof v === "boolean" ? !v : v]))); throw e; }
            }}
            clubLogo={clubLogo}
            clubPlace={clubPlace}
            onSetPlace={async (location: string, spot: { lat: number; lng: number } | null) => { await setLeaguePlace(leagueId, location, spot); onLeagueFlags?.({ location: location.trim() || null, lat: spot?.lat ?? null, lng: spot?.lng ?? null }); }}
            onSetOpen={async (open: boolean) => {
              onLeagueFlags?.({ open_to_join: open });
              try { await setLeagueOpen(leagueId, open); } catch (e) { onLeagueFlags?.({ open_to_join: !open }); throw e; }
            }}
            onSetLogo={async (logo: string | null) => { await setLeagueLogo(leagueId, logo); onLeagueFlags?.({ logo_url: logo }); }}
            isOwner={leagueRole === "owner"}
            levelRequests={canSetLevels ? levelRequests : null}
            onDecideLevelRequest={decideRequest}
            onKeepDisputed={canManageMatches ? keepDisputed : undefined}
            onRemoveDisputed={removeDisputed}
            onSetLevelFor={canSetLevels ? setLevelFor : undefined}
            onSetHistoryFor={canSetLevels ? setHistoryFor : undefined}
            onSetStartFor={canSetLevels ? setStartFor : undefined}
            onSetUtrFor={canSetLevels ? setUtrFor : undefined}
            onRenameFor={canSetLevels ? setNameFor : undefined}
            onReload={boardRefresh}
            onStartDoublesCompetition={() => { setSport("doubles"); setTab("fixtures"); setCompCreateSignal((n) => n + 1); }}
            onStartSinglesCompetition={() => { setSport("singles"); setTab("fixtures"); setSinglesCreateSignal((n) => n + 1); }}
            onLogResult={() => setTab("add")}
          />
        )}
        {tab === "matches" && (
          <SubHeader
            title={!matchesFor || matchesFor === meId ? "Your matches" : shortNameOf(players.find((p) => p.id === matchesFor)) + "'s matches"}
            onBack={() => { if (matchesFor && matchesFor !== meId) openProfile(matchesFor); setMatchesFor(null); setTab("profile"); }}
          />
        )}
        {tab === "matches" && (
          <YourMatches
            viewerId={matchesFor || meId}
            meId={meId}
            players={players}
            matches={matches}
            glicko={glickoAll}
            mode={matchesMode}
            onMode={setMatchesMode}
            onOpenPlayer={openProfile}
            onOpenMatch={setMatchDetailId}
            onFixLevels={canSetLevels ? () => { setLevelsFrom("matches"); setTab("levels"); } : undefined}
          />
        )}
        {tab === "levels" && <SubHeader title="Level history" onBack={() => setTab(levelsFrom)} />}
        {tab === "levels" && <LevelRepair players={players} setPlayers={setPlayers} meId={meId} onEstimate={saveLevelEstimate} onSetHistory={canSetLevels && !isFriendlyLeague(gid) ? setHistoryFor : undefined} />}
        {tab === "clubadmin" && <SubHeader title="Trophies & honours" onBack={() => setTab("profile")} />}
        {tab === "clubadmin" && <ClubAdminReview />}
        {tab === "help" && <SubHeader title="Help" onBack={() => setTab("profile")} />}
        {tab === "help" && <HelpGuide onTour={() => setTourOpen(true)} />}
        {tab === "messages" && <Messages startWith={msgWith} onStarted={() => setMsgWith(null)} players={players} onBack={() => setTab("profile")} onOpenProfile={openProfile} />}
        {tab === "friends" && <SubHeader title="Friends" onBack={() => setTab("profile")} />}
        {tab === "friends" && <Friends leagueJoinCode={leagueJoinCode} flash={flash} onMessage={(authId: string) => { setMsgWith(authId); setTab("messages"); }} meAuthId={myAuthId} mePlayerId={meId} players={players} matches={matches} leagueName={group?.name || leagueName} />}
      </div>

      {boardOpen && (
        <ClubBoard
          clubName={group?.name || leagueName || "Club"}
          players={players}
          matches={matches}
          fixtures={fixtures}
          doublesMatches={doublesEnabled ? doubles.matches : undefined}
          joinCode={leagueJoinCode}
          onRefresh={boardRefresh}
          onClose={() => setBoardOpen(false)}
        />
      )}
      {mixerLog && (
        <div style={{ position: "fixed", inset: 0, background: COURT, zIndex: 130, overflowY: "auto", paddingBottom: 40 }}>
          <div style={{ ...wrap, paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 16px" }}>
              <span style={{ fontFamily: body, fontWeight: 600, fontSize: 18, color: FEED_TEXT_HI }}>Log a mixer game</span>
              <button onClick={() => { mixerLog.done(false); setMixerLog(null); }} style={{ background: "none", border: "none", color: FEED_TEXT_MID, fontFamily: body, fontSize: 15, cursor: "pointer" }}>Close</button>
            </div>
            <DoublesEntry
              players={players}
              history={doubles.matches}
              meId={meId}
              onCreatePlayer={addPlayer}
              preset={{ teamA: mixerLog.court.a, teamB: mixerLog.court.b }}
              onSave={async (m) => {
                try { await doubles.add({ ...m, enteredBy: meId }); flash("Logged"); mixerLog.done(true); setMixerLog(null); }
                catch (e: any) { flash(e?.message || "Could not save that doubles match."); }
              }}
            />
          </div>
        </div>
      )}
      {editDoublesId && (() => {
        const m = doubles.matches.find((x) => x.id === editDoublesId);
        if (!m) return null;
        // Who may change it is exactly who the database lets: one of the
        // four, or league staff. Delete is staff only, as the RLS says.
        const mayEdit = [...m.teamA, ...m.teamB].includes(meId) || !!canManageMatches;
        const close = () => setEditDoublesId(null);
        return (
          // Above ProfileModal (120): a result opened from somebody's doubles
          // profile has to open on top of it, not behind.
          <div style={{ position: "fixed", inset: 0, background: COURT, zIndex: 130, overflowY: "auto", paddingBottom: 40 }}>
            <div style={{ ...wrap, paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 16px" }}>
                <span style={{ fontFamily: body, fontWeight: 600, fontSize: 18, color: FEED_TEXT_HI }}>{mayEdit ? "Edit doubles result" : "Doubles result"}</span>
                <button onClick={close} style={{ background: "none", border: "none", color: FEED_TEXT_MID, fontFamily: body, fontSize: 15, cursor: "pointer" }}>Close</button>
              </div>
              {mayEdit ? (
                <DoublesEntry
                  key={m.id}
                  players={players}
                  history={doubles.matches.filter((x) => x.id !== m.id)}
                  meId={meId}
                  onCreatePlayer={addPlayer}
                  initial={{ teamA: m.teamA, teamB: m.teamB, sets: m.sets, winner: m.winner, playedAt: m.playedAt }}
                  onSave={async (patch) => {
                    try { await doubles.edit(m.id, patch); flash("Result updated"); close(); }
                    catch (e: any) { flash(e?.message || "Couldn't save that change."); }
                  }}
                  onDelete={canManageMatches ? async () => {
                    try { await doubles.remove(m.id); flash("Result deleted"); close(); }
                    catch (e: any) { flash(e?.message || "Couldn't delete that."); }
                  } : undefined}
                />
              ) : (
                <div style={{ margin: "12px 16px 0", padding: 16, borderRadius: 20, background: PANEL }}>
                  <DoublesScoreline match={m} players={players} meId={meId} when={fmtDate(m.playedAt)} />
                  <div style={{ fontFamily: body, fontSize: 13, color: FEED_TEXT_MID, marginTop: 8 }}>Only the four players or club organisers can change this result.</div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {menuOpen && (
        <div onClick={() => setMenuOpen(false)} style={{ position: "fixed", inset: 0, background: FEED_OVERLAY, display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 96 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: PANEL, width: "100%", maxWidth: 620, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: "18px 16px 36px", boxShadow: "0 -8px 30px var(--shadow-strong)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontFamily: body, fontWeight: 600, fontSize: 13, color: MUTED }}>Menu</span>
              <button onClick={() => setMenuOpen(false)} style={{ background: PANEL, border: "none", color: MUTED, borderRadius: 14, padding: "5px 12px", fontFamily: body, fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Close</button>
            </div>
            {/* Pared down on 27 Sep (Sam: "just trying to clean things up").
                Messages, Compare players and Friends each had a second home
                and the menu was the duplicate: Messages is the robin in the
                header on every screen, Compare is Table → Compare, and
                Friends is the Friends row at the foot of your profile. The
                screens are untouched — only the extra doors are gone. */}
            <div style={listCard}>
              {/* The theme picker's home since the top row became the same on
                  every tab (2026-10-24). */}
              <div style={{ ...listRow, cursor: "default" }}><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Theme</span><ThemePicker /></div>
              <button onClick={() => { setMenuOpen(false); setTab("myprofile"); }} style={listRow}><User size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Edit my profile</span><span style={{ color: MUTED }}>›</span></button>
              <button onClick={() => { setMenuOpen(false); setTab("settings"); }} style={listRow}><Gear size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>{canManageMatches || isFriendlyLeague(gid) ? "Run your club" : "Club"}</span><span style={{ color: MUTED }}>›</span></button>
              {(canSetLevels || isFriendlyLeague(gid)) && <button onClick={() => { setMenuOpen(false); setLevelsFrom("profile"); setTab("levels"); }} style={listRow}><Clock size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Level history</span>{missingLevelHistory > 0 && <span style={{ fontFamily: body, fontWeight: 600, fontSize: 12, color: COURT, background: BALL, borderRadius: 999, padding: "1px 8px" }}>{missingLevelHistory}</span>}<span style={{ color: MUTED }}>›</span></button>}
              {<button onClick={() => { setMenuOpen(false); setTab("clubadmin"); }} style={listRow}><Trophy size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Trophies &amp; honours</span>{!isClubAdmin && <span style={{ fontFamily: body, fontWeight: 500, fontSize: 12, color: FEED_TEXT_MID }}>Set up</span>}<span style={{ color: MUTED }}>›</span></button>}
              {canManageMatches && !personal && !isFriendlyLeague(gid) && <button onClick={() => { setMenuOpen(false); setBoardOpen(true); }} style={listRow}><Tv size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Clubhouse TV</span><span style={{ color: MUTED }}>›</span></button>}
              <button onClick={() => { setMenuOpen(false); setTab("help"); }} style={listRow}><HelpCircle size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Help</span><span style={{ color: MUTED }}>›</span></button>
              <a href="/privacy" style={{ ...listRow, textDecoration: "none" }}><Lock size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Privacy</span><span style={{ color: MUTED }}>›</span></a>
              {/* Log out, where people look for it (Sam couldn't find it: it
                  was only at the foot of Run your club). One tap — signing out
                  loses nothing. */}
              <button onClick={async () => { setMenuOpen(false); try { await supabase?.auth.signOut(); } catch {} if (typeof window !== "undefined") window.location.href = "/"; }} style={listRow}><LogOut size={18} color={BALL} /><span style={{ flex: 1, textAlign: "left", fontFamily: body, fontSize: 15, color: CHALK }}>Log out</span></button>
            </div>
          </div>
        </div>
      )}
      {recapOpen && recapOn && myRecap && (
        <div className="sw-overlay" style={{ position: "fixed", inset: 0, zIndex: 119, overflowY: "auto", WebkitOverflowScrolling: "touch", background: COURT }}>
          <YearRecap thisYear={myRecap.year} years={recapYears(recapMe!, matches, doublesEnabled ? doubles.matches : [], myRecap.year)} sportYears={{ singles: recapYears(recapMe!, matches, [], myRecap.year), doubles: recapYears(recapMe!, [], doublesEnabled ? doubles.matches : [], myRecap.year) }} load={recapLoad} open={recapOn.open} me={players.find((p: any) => p.id === recapMe)} players={players} clubName={group?.name || leagueName || "Club"} onBack={() => setRecapOpen(false)} />
        </div>
      )}
      {searchOpen && (
        <div className="sw-overlay" style={{ position: "fixed", inset: 0, zIndex: 119, overflowY: "auto", WebkitOverflowScrolling: "touch", background: COURT }}>
          <PlayerSearch
            leagueAuthIds={(gdata.players || []).map((p: any) => p.auth_id).filter(Boolean)}
            onOpen={(id) => setPendingIntent({ kind: "profile", authId: id })}
            onBack={() => setSearchOpen(false)}
          />
        </div>
      )}
      {publicProfileId && (
        <div key={publicProfileId} className="sw-overlay" style={{ position: "fixed", inset: 0, zIndex: 121, overflowY: "auto", WebkitOverflowScrolling: "touch", background: COURT }}>
          <PublicProfile id={publicProfileId} onBack={() => setPublicProfileId(null)} />
        </div>
      )}
      {challengeSheet && (() => {
        const them = players.find((p: any) => p.id === challengeSheet);
        if (!them || !meId) return null;
        return (
          <ChallengeSheet
            name={fullNameOf(them)}
            hasAccount={!!them.auth_id}
            homeVenue={clubVenue}
            onClose={() => setChallengeSheet(null)}
            onSend={async (whenIso, mins, venue) => {
              const ok = await addFixture(meId, them.id, whenIso, mins, venue || undefined);
              return ok;
            }}
          />
        );
      })()}
      {profilePlayer && (
        <ProfileModal
          beside={besideTable}
          player={profilePlayer} {...shared} profileYear={profileYear} onClose={() => setProfileId(null)}
          sport={sport} onSport={setSport}
          doubles={!!doublesEnabled && !personal && !doubles.unavailable ? {
            matches: doubles.matches,
            leagueName: group?.name || leagueName || "Club",
            onOpenMatch: setEditDoublesId,
          } : undefined}
        />
      )}
      {legacyPlayer && <LegacyProfile player={legacyPlayer} players={players} matches={matches} meId={meId} nameOf={nameOf} onOpenMatch={setMatchDetailId} onClose={() => setLegacyId(null)} />}
      {matchDetailMatch && <MatchDetail match={matchDetailMatch} players={players} matches={matches} nameOf={nameOf} meId={meId} onProposeEdit={proposeEdit} onUpdateExtras={editMatch} onProposeDelete={proposeDelete} onAgreeDelete={agreeDelete} onCancelDelete={cancelDeleteRequest} onAdminCorrect={canManageMatches ? adminCorrect : undefined} onAgreeLegacy={agreeLegacy} onRejectLegacy={rejectLegacy} groupName={group?.name} season={(group as any)?.season} organiser={canManageMatches} onOpenProfile={(id) => { setMatchDetailId(null); openProfile(id); }} onClose={() => setMatchDetailId(null)} />}
      {groupSheet && (
        <GroupSheet
          // The club you are in is always listed, even if the list of clubs
          // has not arrived (an invite join, the dev league).
          clubs={(clubs || []).some((c: any) => c.id === leagueId) || isFriendlyLeague(gid) ? clubs : [{ id: leagueId, name: leagueName || group?.name || "Club", role: leagueRole }, ...(clubs || [])]}
          sizes={clubSizes} currentClubId={leagueId} friendly={isFriendlyLeague(gid)} summaries={clubSummaries}
          onLeave={async (c: any) => { await leaveLeague(c.id); if (typeof window !== "undefined") window.location.href = "/"; }}
          onSwitchClub={(c: any) => { setGroupSheet(false); setPersonal(false); onSwitchClub?.(c); }}
          onCreate={() => { setGroupSheet(false); onClubAction?.("create"); }}
          onJoin={() => { setGroupSheet(false); onClubAction?.("join"); }}
          groups={groups} currentId={gid} onSwitch={(id: string) => { setPersonal(false); switchGroup(id); }}
          onManageLeagues={onManageLeagues} onClose={() => setGroupSheet(false)}
        />
      )}
      {!onboarded && meId && <Onboarding me={me} onFinish={finishOnboarding} />}
      {/* After onboarding, never on top of it; once, or when asked from Help. */}
      {meId && onboarded && (tourOpen || tourSeen === false) && (
        <FirstTour onTab={(t) => { setProfileId(null); setTab(t); }} onDone={closeTour} />
      )}
      <BottomNav tab={tab} setTab={(t) => { setProfileId(null); setTab(t); }} />
      {toast && <div style={{ position: "fixed", bottom: 96, left: "50%", transform: "translateX(-50%)", background: FEED_RAISED, color: FEED_TEXT_HI, fontFamily: body, fontWeight: 600, padding: "12px 18px", borderRadius: 999, fontSize: 13, boxShadow: "0 8px 24px var(--shadow-strong)", zIndex: 80 }}>{toast}</div>}
    </div>
  );
}
