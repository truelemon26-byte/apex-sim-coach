// @ts-nocheck
import { SERIES, SPONSORS, TEAMS, fmtCr } from './catalog'
import { addDays, dayOf, hashStr } from './conditions'
import { CareerError, news, tx } from './engine'
import { showroomBonuses } from './showroomUpgrades'
export var EMPTY_OFF_SEASON = {
  transfers: [],
  driverTeams: {},
  sponsorOffers: [],
  windows: []
};
export function offSeasonOf(st) {
  const o = st.offSeason;
  if (!o) return {
    transfers: [],
    driverTeams: {},
    sponsorOffers: [],
    windows: []
  };
  return {
    transfers: Array.isArray(o.transfers) ? o.transfers : [],
    driverTeams: o.driverTeams && typeof o.driverTeams === "object" ? {
      ...o.driverTeams
    } : {},
    sponsorOffers: Array.isArray(o.sponsorOffers) ? o.sponsorOffers : [],
    windows: Array.isArray(o.windows) ? o.windows : []
  };
}
/** True when an ISO date (YYYY-MM-DD) falls inside the July–August summer break (before September 1). */
export function isSummerBreakDay(isoDay) {
  const d = dayOf(isoDay);
  const month = Number(d.slice(5, 7));
  return month === 7 || month === 8;
}
/** First Sunday on or after YYYY-09-01 (when championship racing resumes after the summer break). */
export function summerBreakResumeSunday(year) {
  const sept1 = `${year}-09-01`;
  const dow = (/* @__PURE__ */new Date(sept1 + "T00:00:00Z")).getUTCDay();
  return addDays(sept1, dow === 0 ? 0 : 7 - dow);
}
/** If a candidate race Sunday falls in July or August, push it to the first Sunday of September. */
export function skipSummerBreakSunday(sundayIso) {
  const d = dayOf(sundayIso);
  if (!isSummerBreakDay(d)) return d;
  return summerBreakResumeSunday(Number(d.slice(0, 4)));
}
/** Check whether the career is currently in the July–September summer break (or sitting right at the break before a September round). */
export function summerBreakInfo(st, currentDay) {
  const d = dayOf(currentDay);
  const year = Number(d.slice(0, 4));
  const startDate = `${year}-07-01`;
  const resumeDate = `${year}-09-01`;
  const nextOpen = (st.seasons.find(s => !s.done) ?? null)?.rounds.find(r => r.status !== "done") ?? null;
  const nextRaceDate = nextOpen ? dayOf(nextOpen.date) : null;
  if (isSummerBreakDay(d)) return {
    active: true,
    year,
    startDate,
    resumeDate,
    nextRaceDate,
    reason: "in-break"
  };
  const month = Number(d.slice(5, 7));
  const dom = Number(d.slice(8, 10));
  if (month === 6 && dom >= 15 && (!nextRaceDate || nextRaceDate >= resumeDate)) return {
    active: true,
    year,
    startDate,
    resumeDate,
    nextRaceDate,
    reason: "upcoming-break"
  };
  return {
    active: false,
    year,
    startDate,
    resumeDate,
    nextRaceDate,
    reason: "none"
  };
}
export var EXTRA_PADDOCK_TEAMS = ["Redline Motorsport", "Northern Racing", "Apex Works", "Vortex GT", "Kestrel Racing", "Halcyon Endurance", "Apex Factory Team", "GravelWorks Rally", "Silverstone Engineering", "Brabham Heritage Racing", "Calder Motorsport", "Bavaria Touring Works"];
export function pick(xs, seed) {
  return xs[hashStr(seed) % xs.length];
}
/** Generate 3–5 FIFA-style AI driver transfers for an off-season or summer silly-season window. */
export function generateOffSeasonTransfers(st, windowKey, date, season) {
  const driverTeams = {
    ...offSeasonOf(st).driverTeams
  };
  const targetSeason = season ?? st.seasons.at(-1) ?? null;
  const series = targetSeason?.series ?? "hothatch";
  const tier = targetSeason?.tier ?? 1;
  const seasonNo = targetSeason?.number ?? Math.max(1, st.seasons.length);
  const poolNames = targetSeason?.rivals?.length ? targetSeason.rivals.map(r => r.name) : (st.rivalRoster ?? []).map(r => r.name);
  const uniqueNames = [...new Set(poolNames)];
  if (!uniqueNames.length) return {
    transfers: [],
    driverTeams
  };
  const teamNames = [... /* @__PURE__ */new Set([...TEAMS.map(t => t.name), ...(targetSeason?.teams?.map(t => t.name) ?? []), ...EXTRA_PADDOCK_TEAMS])];
  const count = Math.min(4, Math.max(2, Math.min(uniqueNames.length, 3 + hashStr(windowKey + ":n") % 2)));
  const chosen = [];
  const sorted = [...uniqueNames].sort((a, b) => hashStr(windowKey + a) - hashStr(windowKey + b));
  for (const name of sorted) {
    if (chosen.length >= count) break;
    chosen.push(name);
  }
  const kinds = ["factory-signing", "promotion", "swap", "rookie-callup"];
  const sLabel = SERIES.find(s => s.id === series)?.short ?? series;
  return {
    transfers: chosen.map((driverName, idx) => {
      const fromTeam = driverTeams[driverName] ?? pick(teamNames, windowKey + ":from:" + driverName);
      const otherTeams = teamNames.filter(t => t !== fromTeam);
      const toTeam = pick(otherTeams.length ? otherTeams : teamNames, windowKey + ":to:" + driverName + ":" + idx);
      driverTeams[driverName] = toTeam;
      const kind = kinds[(hashStr(windowKey + ":k:" + driverName) + idx) % kinds.length];
      const moveDate = addDays(dayOf(date), idx * 4 + 1);
      const headline = kind === "factory-signing" ? `${driverName} signs factory deal with ${toTeam}` : kind === "promotion" ? `${driverName} promoted to ${toTeam} for next campaign` : kind === "rookie-callup" ? `${toTeam} call up ${driverName} from ${fromTeam}` : `Silly season: ${driverName} switches from ${fromTeam} to ${toTeam}`;
      const detail = kind === "factory-signing" ? `After strong pace in ${sLabel}, ${driverName} leaves ${fromTeam} to lead ${toTeam}'s programme on a multi-round works contract.` : kind === "promotion" ? `${toTeam} have snapped up ${driverName} following a standout run with ${fromTeam}.` : kind === "rookie-callup" ? `${toTeam} confirmed ${driverName} will step into their seat after impressing in testing.` : `Paddock musical chairs: ${driverName} departs ${fromTeam} and joins ${toTeam} ahead of the next championship.`;
      return {
        id: `tr:${windowKey}:${idx}`,
        season: seasonNo,
        date: moveDate,
        driverName,
        fromTeam,
        toTeam,
        series,
        tier,
        headline,
        detail,
        kind
      };
    }),
    driverTeams
  };
}
/** Generate 2–3 FIFA-style off-season sponsor contract offers with signing bonuses. */
export function generateOffSeasonSponsors(st, windowKey, date) {
  const held = new Set((st.sponsors ?? []).map(s => s.id));
  const avail = SPONSORS.filter(s => !held.has(s.id));
  const sorted = [...(avail.length ? avail : SPONSORS)].sort((a, b) => hashStr(windowKey + ":sp:" + a.id) - hashStr(windowKey + ":sp:" + b.id));
  const picks = sorted.slice(0, Math.min(3, sorted.length));
  const sb = showroomBonuses(st);
  const repBoost = 1 + Math.min(.35, Math.max(0, st.reputation) * .005);
  return picks.map((sp, i) => {
    const retainer = Math.round(sp.retainer * repBoost * (1.08 + i * .05) / 10) * 10;
    const baseSigning = Math.round(sp.retainer * (1.5 + i * .5) / 50) * 50;
    const signingBonus = Math.round(baseSigning * (1 + sb.signingBonus));
    const lengthRounds = i === 0 ? 5 : i === 1 ? 8 : 12;
    return {
      id: `osp:${windowKey}:${sp.id}`,
      sponsorId: sp.id,
      name: sp.name,
      tagline: sp.pitch ?? sp.name,
      retainer,
      signingBonus,
      winBonus: Math.round((sp.winBonus ?? Math.round(sp.retainer * .5)) * 1.1),
      podiumBonus: Math.round((sp.podiumBonus ?? Math.round(sp.retainer * .25)) * 1.1),
      lengthRounds,
      minRep: Math.max(0, sp.minLicenceGrade > 1 ? (sp.minLicenceGrade - 1) * 8 : 0),
      createdAt: dayOf(date),
      expiresDate: addDays(dayOf(date), 45),
      status: "open",
      pitch: `Off-season commercial offer: ${fmtCr(retainer)}/round for ${lengthRounds} rounds plus an immediate ${fmtCr(signingBonus)} signing bonus.`
    };
  });
}
/** Populate an off-season or summer-break window once (idempotent by windowKey). */
export function triggerOffSeasonWindow(st, windowKey, date, season) {
  const cur = offSeasonOf(st);
  if (cur.windows.includes(windowKey)) return st;
  const {
    transfers,
    driverTeams
  } = generateOffSeasonTransfers(st, windowKey, date, season);
  const offers = generateOffSeasonSponsors(st, windowKey, date);
  const next = {
    transfers: [...transfers, ...cur.transfers].slice(0, 30),
    driverTeams,
    sponsorOffers: [...offers, ...cur.sponsorOffers.filter(o => o.status === "open")].slice(0, 8),
    windows: [...cur.windows, windowKey]
  };
  let s = {
    ...st,
    offSeason: next
  };
  if (transfers.length) s = news(s, "contract", `Silly season: ${transfers[0].headline} (+${transfers.length - 1} more driver move${transfers.length - 1 === 1 ? "" : "s"}).`, void 0, date);
  if (offers.length) s = news(s, "sponsor", `Off-season sponsor window open: ${offers.length} new commercial offer${offers.length === 1 ? "" : "s"} with signing bonuses.`, void 0, date);
  return s;
}
/** Accept an off-season sponsor offer: signs the sponsor (max 3 active) and pays the immediate signing bonus. */
export function acceptOffSeasonSponsor(st, offerId, at = (/* @__PURE__ */new Date()).toISOString()) {
  const cur = offSeasonOf(st);
  const offer = cur.sponsorOffers.find(o => o.id === offerId);
  if (!offer || offer.status !== "open") throw new CareerError("That sponsor offer is no longer open.");
  if (st.sponsors.some(s => s.id === offer.sponsorId)) throw new CareerError("You already have a deal with " + offer.name + ".");
  if (st.sponsors.length >= 3) throw new CareerError("You already hold 3 active sponsors. Drop one in Sponsors & teams first.");
  let s = tx(st, offer.signingBonus, "sponsor", `${offer.name}: off-season signing bonus`, "osp:" + offer.id, at);
  const deal = {
    id: offer.sponsorId,
    since: at,
    met: [],
    lengthId: offer.lengthRounds <= 5 ? "trial" : offer.lengthRounds <= 8 ? "season" : "multi2",
    lengthRounds: offer.lengthRounds,
    roundsLeft: offer.lengthRounds,
    retainer: offer.retainer,
    winBonus: offer.winBonus,
    podiumBonus: offer.podiumBonus,
    hits: 0,
    misses: 0
  };
  s = {
    ...s,
    sponsors: [...s.sponsors, deal],
    offSeason: {
      ...cur,
      sponsorOffers: cur.sponsorOffers.map(o => o.id === offerId ? {
        ...o,
        status: "accepted"
      } : o)
    }
  };
  return news(s, "sponsor", `Signed off-season deal with ${offer.name} (${fmtCr(offer.retainer)}/round + ${fmtCr(offer.signingBonus)} signing bonus).`, void 0, at);
}
/** Decline an off-season sponsor offer. */
export function declineOffSeasonSponsor(st, offerId) {
  const cur = offSeasonOf(st);
  return {
    ...st,
    offSeason: {
      ...cur,
      sponsorOffers: cur.sponsorOffers.map(o => o.id === offerId ? {
        ...o,
        status: "declined"
      } : o)
    }
  };
}
