// Expanded British-English motorsport copy banks for emails, contract offers,
// sponsor letters, workshop reports, off-season transfers and Paddock Feed articles.
// Every template uses real car make/model, track, series, rival and context fields,
// and carries a stable id for save-compatible no-repeat selection (mediaText.ts).
import { formatCarLabel, carWithArticle, plural } from './mediaText'

export interface DebriefCtx {
  round: number; track: string; series: string; car: string
  position: number; dnf: boolean; clean?: boolean
  gained?: number; damagePct: number; penalties: number
  rivalName?: string; rivalAhead?: boolean
  winStreak?: number; champPos?: number
}
export type DebriefTpl = { id: string; group: 'win' | 'podium' | 'points' | 'back' | 'dnf'; text: (c: DebriefCtx) => string }

export const DEBRIEF_BANK: readonly DebriefTpl[] = [
  // Wins (5)
  { id: 'deb-win-1', group: 'win', text: (c) => `Round ${c.round} at ${c.track} is yours. You put ${carWithArticle(c.car)} on the top step and controlled the pace from the cockpit — here is the full telemetry debrief.` },
  { id: 'deb-win-2', group: 'win', text: (c) => `Chequered flag first at ${c.track} in ${carWithArticle(c.car)}.${(c.winStreak ?? 0) >= 2 ? ` That makes ${c.winStreak} wins on the bounce.` : ''} Everything from the data loggers is below.` },
  { id: 'deb-win-3', group: 'win', text: (c) => `Brilliant job at ${c.track} — P1 in ${c.series} with ${carWithArticle(c.car)}${c.clean ? ' and not a mark on the bodywork' : ''}. Full numbers from the pit wall below.` },
  { id: 'deb-win-4', group: 'win', text: (c) => `Victory in Round ${c.round} at ${c.track}.${c.rivalName ? ` Keeping ${c.rivalName} behind in ${carWithArticle(c.car)} took proper composure.` : ` ${carWithArticle(c.car)[0].toUpperCase() + carWithArticle(c.car).slice(1)} looked hooked up all afternoon.`} Here is the full breakdown.` },
  { id: 'deb-win-5', group: 'win', text: (c) => `Top step at ${c.track}! ${carWithArticle(c.car)[0].toUpperCase() + carWithArticle(c.car).slice(1)} delivered when it mattered most. Let us lock in what worked before the next round.` },
  // Podiums (4)
  { id: 'deb-pod-1', group: 'podium', text: (c) => `Silverware at ${c.track}: P${c.position} in ${carWithArticle(c.car)}. Solid haul for the ${c.series} table — here is what the telemetry shows.` },
  { id: 'deb-pod-2', group: 'podium', text: (c) => `Round ${c.round} ends on the podium — P${c.position} at ${c.track} with ${carWithArticle(c.car)}.${(c.gained ?? 0) >= 3 ? ` Climbing ${plural(c.gained!, 'place')} through the pack made that trophy.` : ''} Full debrief below.` },
  { id: 'deb-pod-3', group: 'podium', text: (c) => `P${c.position} at ${c.track} and another trophy for the cabinet. ${carWithArticle(c.car)[0].toUpperCase() + carWithArticle(c.car).slice(1)} had real pace — let us look at where the last tenth for the win lives.` },
  { id: 'deb-pod-4', group: 'podium', text: (c) => `Tidy afternoon at ${c.track}: P${c.position} in ${carWithArticle(c.car)}${c.clean ? ' with a spotless run' : ''}. Here are the lap traces and standings.` },
  // Points (4)
  { id: 'deb-pts-1', group: 'points', text: (c) => `Round ${c.round} at ${c.track} is in the books: P${c.position} in ${carWithArticle(c.car)} and useful points banked. Full data breakdown below.` },
  { id: 'deb-pts-2', group: 'points', text: (c) => `P${c.position} at ${c.track}. Not a trophy day, but you brought ${carWithArticle(c.car)} home in the points and gave us clean data to build on.` },
  { id: 'deb-pts-3', group: 'points', text: (c) => `Points on the board from Round ${c.round} at ${c.track} — P${c.position} in ${carWithArticle(c.car)}.${c.penalties > 0 ? ` The stewards\' report cost us a little ground.` : ''} Here is the full engineering read.` },
  { id: 'deb-pts-4', group: 'points', text: (c) => `Hard-earned P${c.position} in ${c.series} at ${c.track}. Let us study where ${carWithArticle(c.car)} was quick and where we can trim the spread next time.` },
  // Outside points (4)
  { id: 'deb-back-1', group: 'back', text: (c) => `Tough shift at ${c.track}: P${c.position} in ${carWithArticle(c.car)}. Days like this still tell us plenty once we overlay the sector times.` },
  { id: 'deb-back-2', group: 'back', text: (c) => `Round ${c.round} at ${c.track} finishes P${c.position}. Not where we want ${carWithArticle(c.car)}, so let us dig into the lap spread and set-up notes below.` },
  { id: 'deb-back-3', group: 'back', text: (c) => `A bruising afternoon in ${c.series} at ${c.track} ending P${c.position}. Head up — the telemetry from ${carWithArticle(c.car)} shows exactly where the time went.` },
  { id: 'deb-back-4', group: 'back', text: (c) => `P${c.position} at ${c.track} is one to learn from and park. Here is the honest engineering summary for ${carWithArticle(c.car)}.` },
  // DNF (4)
  { id: 'deb-dnf-1', group: 'dnf', text: (c) => `Round ${c.round} at ${c.track} ended early with a retirement in ${carWithArticle(c.car)}. Let us review what we recorded before it stopped and reset for the next round.` },
  { id: 'deb-dnf-2', group: 'dnf', text: (c) => `Gutting finish to ${c.track} — ${carWithArticle(c.car)} did not see the chequered flag.${c.damagePct >= 10 ? ` The workshop is already checking the ${c.damagePct}% damage report.` : ''} Data from the laps completed is below.` },
  { id: 'deb-dnf-3', group: 'dnf', text: (c) => `DNF at ${c.track}. No sugar-coating it, that costs points in ${c.series}, but we still logged useful pace data from ${carWithArticle(c.car)} before the retirement.` },
  { id: 'deb-dnf-4', group: 'dnf', text: (c) => `An early bath in Round ${c.round} at ${c.track}. Dust it off — here is everything the pit wall captured from ${carWithArticle(c.car)} before the stoppage.` }
]

export interface TeamOfferCtx {
  teamName: string; seriesLabel: string; car: string; salary: string
  coversEntry: boolean; clause: string; wins: number; podiums: number
}
export const TEAM_OFFER_BANK: readonly { id: string; subject: (c: TeamOfferCtx) => string; body: (c: TeamOfferCtx) => string }[] = [
  { id: 'to-1', subject: (c) => `Contract offer · ${c.teamName}`, body: (c) => `We have been tracking your pace in ${carWithArticle(c.car)} closely. ${c.teamName} have an open race seat for ${c.seriesLabel} and we want you in our garage — ${c.salary} per round${c.coversEntry ? ', with entry fees covered by the team' : ''}.` },
  { id: 'to-2', subject: (c) => `Race seat proposal · ${c.teamName}`, body: (c) => `${c.wins > 0 ? `Your ${plural(c.wins, 'win')} did not go unnoticed at our factory.` : `Your recent consistency caught our chief engineer's eye.`} ${c.teamName} would like to put formal terms on the table for ${c.seriesLabel}.` },
  { id: 'to-3', subject: (c) => `Works approach · ${c.teamName}`, body: (c) => `We need a driver who can deliver week in, week out, and what you have shown in ${carWithArticle(c.car)} fits our brief. Review the ${c.teamName} terms below — you are free to sign or stay where you are.` },
  { id: 'to-4', subject: (c) => `Driver contract · ${c.teamName}`, body: (c) => `Our sporting director asked me to reach out directly. ${c.teamName} are preparing our ${c.seriesLabel} programme and have earmarked a seat for you at ${c.salary} a round.` },
  { id: 'to-5', subject: (c) => `Seat available · ${c.teamName}`, body: (c) => `After watching how you handled ${carWithArticle(c.car)} against a tough field, the board at ${c.teamName} approved an official offer. ${c.coversEntry ? 'We take care of entry fees so you can focus purely on the stopwatch.' : 'Standard driver terms apply, with a podium bonus on top.'}` },
  { id: 'to-6', subject: (c) => `Official offer · ${c.teamName}`, body: (c) => `${c.podiums >= 3 ? `${plural(c.podiums, 'podium')} tells us you belong at the front of the grid.` : 'We like how cleanly you build a race weekend.'} ${c.teamName} want to bring you into our ${c.seriesLabel} squad for the coming rounds.` },
  { id: 'to-7', subject: (c) => `Paddock approach · ${c.teamName}`, body: (c) => `No need for rumours — here it is in writing. ${c.teamName} want you driving under our banner in ${c.seriesLabel}, backed by full pit-wall support and a ${c.salary} round retainer.` },
  { id: 'to-8', subject: (c) => `Contract terms · ${c.teamName}`, body: (c) => `Your telemetry and racecraft in ${carWithArticle(c.car)} stood out in our driver review. ${c.teamName} are offering a full seat with clear targets: ${c.clause}.` },
  { id: 'to-9', subject: (c) => `Factory seat talk · ${c.teamName}`, body: (c) => `We are sharpening our line-up for ${c.seriesLabel} and your name was first on the whiteboard. Take a look at the ${c.teamName} contract below and let us know if you want in.` },
  { id: 'to-10', subject: (c) => `Driver invitation · ${c.teamName}`, body: (c) => `Strong results in ${carWithArticle(c.car)} earn phone calls in this paddock. ${c.teamName} are ready to sign you on ${c.salary} per round${c.coversEntry ? ' plus full entry-fee backing' : ''}.` }
]

export interface BranchOfferCtx {
  teamName: string; title: string; srcShort: string; unlockSummary: string
  slPoints?: number; slRequired?: number
}
export const BRANCH_OFFER_BANK: readonly { id: string; kind: 'f1' | 'stepup'; body: (c: BranchOfferCtx) => string }[] = [
  { id: 'bo-f1-1', kind: 'f1', body: (c) => `With ${c.slPoints} FIA Super Licence points and your F2 International campaign complete, you have met the threshold for Formula 1. ${c.teamName} are offering you a works seat — accept whenever you are ready, or stay put if you want another year where you are.` },
  { id: 'bo-f1-2', kind: 'f1', body: (c) => `${c.slPoints} Super Licence points puts you on a very short list. The board at ${c.teamName} have signed off on a Formula 1 contract to unlock ${c.unlockSummary}.` },
  { id: 'bo-f1-3', kind: 'f1', body: (c) => `Every driver dreams of this letter. Your F2 International record and ${c.slPoints}/${c.slRequired} Super Licence points qualify you for the top flight, and ${c.teamName} want your signature.` },
  { id: 'bo-f1-4', kind: 'f1', body: (c) => `The FIA has verified your ${c.slPoints} Super Licence points. ${c.teamName} are opening the door to Formula 1 — accept to unlock ${c.unlockSummary}, or decline with no penalty.` },
  { id: 'bo-up-1', kind: 'stepup', body: (c) => `Your results across National, European and International ${c.srcShort} have earned a genuine step up. ${c.teamName} are offering you a seat — accept to unlock ${c.unlockSummary}, or stay in ${c.srcShort} as long as you like.` },
  { id: 'bo-up-2', kind: 'stepup', body: (c) => `Winning International ${c.srcShort} proved you have outgrown the lower rungs if you choose to move on. ${c.teamName} have put a progression contract on the table for ${c.unlockSummary}.` },
  { id: 'bo-up-3', kind: 'stepup', body: (c) => `We watched your entire climb through ${c.srcShort} from National to International P1. ${c.teamName} would be proud to run you next — the offer stays optional if you prefer to defend your current crown.` },
  { id: 'bo-up-4', kind: 'stepup', body: (c) => `Scouts from ${c.teamName} flagged your International ${c.srcShort} title immediately. Sign below to open ${c.unlockSummary}, or decline and keep racing where you are.` }
]

export interface SponsorApproachCtx {
  sponsorName: string; car: string; lastWin: boolean; podiums: number; wins: number; races: number; track?: string
}
export const SPONSOR_APPROACH_BANK: readonly { id: string; subject: (c: SponsorApproachCtx) => string; intro: (c: SponsorApproachCtx) => string }[] = [
  { id: 'sp-1', subject: (c) => `Sponsorship approach · ${c.sponsorName}`, intro: (c) => `We have been following your recent outings in ${carWithArticle(c.car)} and want a proper commercial conversation. ${c.lastWin ? 'That victory changed the tone of this offer.' : c.podiums > 0 ? 'Those podium finishes are why this landed now.' : 'We like backing promising drivers before the bigger brands arrive.'}` },
  { id: 'sp-2', subject: (c) => `Partnership proposal · ${c.sponsorName}`, intro: (c) => `Your name came up in our motorsport board meeting this week. Seeing ${carWithArticle(c.car)} running cleanly at the sharp end is exactly the image ${c.sponsorName} want to back.` },
  { id: 'sp-3', subject: (c) => `Livery & backing · ${c.sponsorName}`, intro: (c) => `The results sheet is doing the talking, and ${c.sponsorName} would love to put our branding on ${carWithArticle(c.car)}. ${c.wins > 0 ? `${plural(c.wins, 'win')} already proves you know how to put a sponsor on television.` : 'Start with a short term or lock in a full season below.'}` },
  { id: 'sp-4', subject: (c) => `Commercial terms · ${c.sponsorName}`, intro: (c) => `We have a fresh marketing budget for this season and your campaign in ${carWithArticle(c.car)} ticked every box. Pick a contract length that suits your calendar.` },
  { id: 'sp-5', subject: (c) => `Partner enquiry · ${c.sponsorName}`, intro: (c) => `${c.track ? `Watching ${carWithArticle(c.car)} at ${c.track} sealed it for our commercial team.` : `Your pace in ${carWithArticle(c.car)} caught our eye.`} ${c.sponsorName} are ready to contribute a round retainer plus performance bonuses.` },
  { id: 'sp-6', subject: (c) => `Backing offer · ${c.sponsorName}`, intro: (c) => `A straightforward offer from ${c.sponsorName}: steady round funding, repair cover, and clear targets. We would be proud to run our logo on ${carWithArticle(c.car)}.` },
  { id: 'sp-7', subject: (c) => `Title partner talk · ${c.sponsorName}`, intro: (c) => `Our clients love grassroots-to-pro stories, and what you are building with ${carWithArticle(c.car)} has real momentum. Take a look at the terms below.` },
  { id: 'sp-8', subject: (c) => `Season backing · ${c.sponsorName}`, intro: (c) => `${c.races >= 5 ? `After ${c.races} starts you have shown you can bring ${carWithArticle(c.car)} home consistently.` : `We like getting in on the ground floor with quick drivers.`} ${c.sponsorName} want to join your programme.` },
  { id: 'sp-9', subject: (c) => `Sponsor proposal · ${c.sponsorName}`, intro: (c) => `We ran the numbers on paddock exposure and ${carWithArticle(c.car)} keeps showing up in the highlights. ${c.sponsorName} have drafted a flexible deal for you.` },
  { id: 'sp-10', subject: (c) => `Commercial desk · ${c.sponsorName}`, intro: (c) => `Short trial or multi-season commitment — ${c.sponsorName} are open to both. Put our colours on ${carWithArticle(c.car)} and hit the targets for extra bonuses.` },
  { id: 'sp-11', subject: (c) => `Partnership offer · ${c.sponsorName}`, intro: (c) => `Clean racecraft sells better than anything, and your recent form in ${carWithArticle(c.car)} impressed our directors. Here is what ${c.sponsorName} can offer.` },
  { id: 'sp-12', subject: (c) => `Race programme backing · ${c.sponsorName}`, intro: (c) => `${c.podiums >= 2 ? `With ${plural(c.podiums, 'podium')} on the board, you have earned proper backing.` : `We want to help fund the next step of your campaign in ${carWithArticle(c.car)}.`} Review ${c.sponsorName}'s terms below.` }
]

export interface SponsorRenewalCtx { sponsorName: string; car: string; contractLabel: string; hits: number; misses: number }
export const SPONSOR_RENEWAL_BANK: readonly { id: string; body: (c: SponsorRenewalCtx) => string }[] = [
  { id: 'sr-1', body: (c) => `The season is wrapped and our commercial review is back. With ${plural(c.hits, 'objective')} hit on ${carWithArticle(c.car)}, ${c.sponsorName} want another term — keep ${c.contractLabel} or counter for a new length.` },
  { id: 'sr-2', body: (c) => `Strong partnership this year. ${c.sponsorName} saw real value on ${carWithArticle(c.car)} and are ready to renew on ${c.contractLabel}, or talk terms on a longer commitment.` },
  { id: 'sr-3', body: (c) => `Our board signed off on next year's motorsport spend this morning, and keeping ${c.sponsorName} on ${carWithArticle(c.car)} was an easy yes. Let us know if you want to renew.` },
  { id: 'sr-4', body: (c) => `We tracked every target (${c.hits} hit, ${c.misses} missed) and the return stacks up. ${c.sponsorName} would love to extend beyond ${c.contractLabel}.` },
  { id: 'sr-5', body: (c) => `Another campaign in the books and our guests loved following ${carWithArticle(c.car)}. Sign the renewal below to keep ${c.sponsorName} on the livery, or negotiate fresh terms.` },
  { id: 'sr-6', body: (c) => `Continuity works for both of us. ${c.sponsorName} are happy with the season and have put a renewal offer on your desk.` }
]

export interface WorkshopDamageCtx { car: string; conditionPct: number; faultCount: number; netCost: string; sponsorPct: number }
export const WORKSHOP_DAMAGE_BANK: readonly { id: string; text: (c: WorkshopDamageCtx) => string }[] = [
  { id: 'wd-1', text: (c) => `${carWithArticle(c.car)[0].toUpperCase() + carWithArticle(c.car).slice(1)} came back from the circuit at ${c.conditionPct}% condition with ${plural(c.faultCount, 'fault')}. Unrepaired damage carries straight into your next Assetto Corsa session and costs straight-line power and grip.` },
  { id: 'wd-2', text: (c) => `We got ${carWithArticle(c.car)} up on the stands after unloading and logged ${plural(c.faultCount, 'issue')}. Get it sorted in the Garage before the next round or you will be giving away lap time from lap one.` },
  { id: 'wd-3', text: (c) => `Chief mechanic's note: ${carWithArticle(c.car)} took a proper knock — down to ${c.conditionPct}% overall. ${c.sponsorPct > 0 ? `Your sponsors cover ${c.sponsorPct}% of the bill, leaving ${c.netCost} to clear.` : `Full repair quote is ${c.netCost}.`}` },
  { id: 'wd-4', text: (c) => `Inspection complete on ${carWithArticle(c.car)}: ${plural(c.faultCount, 'fault')} flagged across the chassis and running gear. Leave it unrepaired and Assetto Corsa will load the same bent geometry next time out.` },
  { id: 'wd-5', text: (c) => `Spanner report on ${carWithArticle(c.car)}: condition sits at ${c.conditionPct}%. The mechanics have parts ready in the Garage whenever you give the nod.` },
  { id: 'wd-6', text: (c) => `Battle scars on ${carWithArticle(c.car)} after that last outing (${plural(c.faultCount, 'fault')}, ${c.conditionPct}% condition). Repair it before qualifying if you want full braking stability back.` }
]

export const RD_UPGRADE_BANK: readonly { id: string; text: (car: string, credits: string, count: number) => string }[] = [
  { id: 'rd-1', text: (car, credits, count) => `With ${credits} in the account, ${plural(count, 'upgrade')} are ready to fit on ${carWithArticle(car)}. Open the engine bay in the Garage to bolt them on.` },
  { id: 'rd-2', text: (car, credits) => `Engineering desk: your ${credits} balance covers fresh hardware for ${carWithArticle(car)}. Worth a look before the next round if you want more punch out of the slow corners.` },
  { id: 'rd-3', text: (car, credits, count) => `Parts shelves are stocked — ${plural(count, 'new component')} within your ${credits} budget for ${carWithArticle(car)}. Head to the Garage engine bay to inspect the gains.` },
  { id: 'rd-4', text: (car, credits) => `R&D briefing: ${credits} gives us headroom to sharpen ${carWithArticle(car)} ahead of the next circuit. Hover the engine in the Garage to pick your parts.` }
]

export interface StandingsEmailCtx { doneCount: number; totalRounds: number; me: number; points: number; gapToLead: number; leaderName: string; series: string }
export const STANDINGS_EMAIL_BANK: readonly { id: string; text: (c: StandingsEmailCtx) => string }[] = [
  { id: 'st-1', text: (c) => `${c.doneCount} of ${c.totalRounds} rounds complete in ${c.series}. ${c.me === 1 ? 'You sit on top of the championship table.' : `You hold P${c.me}, ${plural(c.gapToLead, 'point')} adrift of ${c.leaderName}.`}` },
  { id: 'st-2', text: (c) => `Official ${c.series} points update after ${plural(c.doneCount, 'round')}: ${c.me === 1 ? `you lead the way on ${c.points} pts.` : `${c.leaderName} leads the table while you sit P${c.me} (${c.gapToLead} pts back).`}` },
  { id: 'st-3', text: (c) => `The championship picture after Round ${c.doneCount} of ${c.totalRounds}: ${c.me === 1 ? 'P1 overall — everyone else is chasing you now.' : `P${c.me} with ${c.totalRounds - c.doneCount} round${c.totalRounds - c.doneCount === 1 ? '' : 's'} still to run.`}` },
  { id: 'st-4', text: (c) => `Verified ${c.series} standings are in. ${c.me === 1 ? `You top the standings on ${c.points} points with ${c.totalRounds - c.doneCount} to go.` : `You are P${c.me} on ${c.points} points, ${plural(c.gapToLead, 'point')} behind ${c.leaderName}.`}` }
]

export interface FeedRecapCtx {
  series: string; round: number; track: string; winner: string; me: string
  car: string; pos: number; dnf: boolean; dnfReason?: string; clean?: boolean
}
export const FEED_RECAP_BANK: readonly { id: string; group: 'win' | 'podium' | 'finish' | 'dnf'; text: (c: FeedRecapCtx) => string }[] = [
  { id: 'fr-win-1', group: 'win', text: (c) => `${c.series} R${c.round} at ${c.track}: ${c.me} storms to victory in ${carWithArticle(c.car)}${c.clean ? ' without putting a wheel wrong' : ''}. Full report, splits and parc fermé reaction.` },
  { id: 'fr-win-2', group: 'win', text: (c) => `CHEQUERED FLAG at ${c.track}: ${c.me} takes top honours in ${c.series} aboard ${carWithArticle(c.car)}. The move that decided it and how the standings shift.` },
  { id: 'fr-win-3', group: 'win', text: (c) => `Masterclass at ${c.track} — ${c.me} guides ${carWithArticle(c.car)} to Round ${c.round} victory in ${c.series}. Read our full race analysis.` },
  { id: 'fr-win-4', group: 'win', text: (c) => `${c.me} wins ${c.series} Round ${c.round} at ${c.track}! ${carWithArticle(c.car)[0].toUpperCase() + carWithArticle(c.car).slice(1)} was untouchable when it counted.` },
  { id: 'fr-pod-1', group: 'podium', text: (c) => `${c.series} R${c.round} at ${c.track}: ${c.winner} takes the win while ${c.me} brings ${carWithArticle(c.car)} onto the podium in P${c.pos}. Full recap and gaps.` },
  { id: 'fr-pod-2', group: 'podium', text: (c) => `Silverware for ${c.me} at ${c.track} — P${c.pos} in ${carWithArticle(c.car)} behind race winner ${c.winner}. How the podium fight unfolded.` },
  { id: 'fr-pod-3', group: 'podium', text: (c) => `${c.winner} wins a lively ${c.series} encounter at ${c.track}; ${c.me} claims P${c.pos}${c.clean ? ' with a spotless drive' : ''} in ${carWithArticle(c.car)}.` },
  { id: 'fr-fin-1', group: 'finish', text: (c) => `${c.series} R${c.round} at ${c.track}: ${c.winner} wins. ${c.me} brings ${carWithArticle(c.car)} home P${c.pos}${c.clean ? ' with a clean race' : ''}. Recap, gaps and the overtakes everyone is talking about.` },
  { id: 'fr-fin-2', group: 'finish', text: (c) => `Flag falls at ${c.track} with ${c.winner} on top in ${c.series}. ${c.me} finishes P${c.pos} in ${carWithArticle(c.car)} after a fiercely contested afternoon.` },
  { id: 'fr-fin-3', group: 'finish', text: (c) => `Round ${c.round} from ${c.track}: ${c.winner} takes the spoils while ${c.me} settles for P${c.pos} aboard ${carWithArticle(c.car)}. Full classification below.` },
  { id: 'fr-dnf-1', group: 'dnf', text: (c) => `${c.series} R${c.round} at ${c.track}: ${c.winner} takes victory while ${c.me}'s ${formatCarLabel(c.car)} retires early (${c.dnfReason === 'ac-closed' ? 'session failure' : 'DNF'}). Full recap and where it went wrong.` },
  { id: 'fr-dnf-2', group: 'dnf', text: (c) => `Heartbreak at ${c.track} for ${c.me} as ${carWithArticle(c.car)} fails to reach the flag. ${c.winner} capitalises to win ${c.series} Round ${c.round}.` },
  { id: 'fr-dnf-3', group: 'dnf', text: (c) => `Drama in ${c.series} at ${c.track}: ${c.me} is out in ${carWithArticle(c.car)} while ${c.winner} grabs maximum points. Stewards and paddock reaction.` }
]

export const FEED_DRIVER_VOICE_BANK = {
  aggressiveHappy: [
    { id: 'dv-ah-1', text: (pos: number, track: string) => `P${pos} at ${track}. Told you all I would be there when it mattered. Next.` },
    { id: 'dv-ah-2', text: (pos: number, track: string) => `Sent it, made it stick, P${pos} at ${track}. Some people race with the handbrake on. Not me.` },
    { id: 'dv-ah-3', text: (pos: number, track: string) => `Late on the brakes, elbows out, P${pos} at ${track}. That is how you take a trophy.` },
    { id: 'dv-ah-4', text: (pos: number, track: string) => `P${pos} at ${track} and I barely broke a sweat. See you on the front row next round.` }
  ],
  aggressiveHeld: [
    { id: 'dv-al-1', text: (pos: number, track: string) => `P${pos} at ${track}. Got held up behind someone who thinks mirrors are decorative. Plenty to say, saving it for the track.` },
    { id: 'dv-al-2', text: (pos: number, track: string) => `Not my day at ${track}. Not my fault either. See you next round, and I will not be as polite.` },
    { id: 'dv-al-3', text: (pos: number, track: string) => `P${pos} at ${track} after getting chopped twice in the braking zone. Stewards asleep again.` },
    { id: 'dv-al-4', text: (pos: number, track: string) => `Finished P${pos} at ${track}. Remember that move into turn one, because I certainly will.` }
  ],
  aggressiveSad: [
    { id: 'dv-as-1', text: (pos: number, track: string) => `P${pos} at ${track}. Gutted. I will be back angrier.` },
    { id: 'dv-as-2', text: (pos: number, track: string) => `Bin that result at ${track} — P${pos} is nowhere near good enough. Resetting tonight.` },
    { id: 'dv-as-3', text: (pos: number, track: string) => `P${pos} at ${track}. Everything that could go wrong did. Next round cannot come fast enough.` }
  ],
  cleanHappy: [
    { id: 'dv-ch-1', text: (pos: number, track: string) => `P${pos} at ${track}! Massive thanks to the crew, the set-up was mega all race. Clean fight with everyone around me.` },
    { id: 'dv-ch-2', text: (pos: number, track: string) => `Buzzing with P${pos} at ${track}. Proper wheel-to-wheel racing and not a scratch on the bodywork.` },
    { id: 'dv-ch-3', text: (pos: number, track: string) => `P${pos} at ${track} — rewarded the mechanics for a late night in the awning. Onwards to the next one!` },
    { id: 'dv-ch-4', text: (pos: number, track: string) => `What a circuit ${track} is when the balance is dialled in. Thrilled to bring home P${pos}.` }
  ],
  cleanSad: [
    { id: 'dv-cs-1', text: (pos: number, track: string) => `P${pos} today at ${track}. Tough one. Learned plenty on the long runs — head down, back to the sim.` },
    { id: 'dv-cs-2', text: (pos: number, track: string) => `Not the pace we hoped for at ${track}, finishing P${pos}. We will go through the data tonight and come back stronger.` },
    { id: 'dv-cs-3', text: (pos: number, track: string) => `Hard graft for P${pos} at ${track}. Kept it clean and banked what we could — bigger weekends ahead.` }
  ],
  calculatedHappy: [
    { id: 'dv-kh-1', text: (pos: number, track: string, strength: string) => `P${pos} at ${track}. Executed the plan. ${strength} made the difference.` },
    { id: 'dv-kh-2', text: (pos: number, track: string, strength: string) => `Clinical afternoon at ${track} for P${pos}. Managed the tyres and leaned on ${strength.toLowerCase()} in the closing laps.` },
    { id: 'dv-kh-3', text: (pos: number, track: string) => `P${pos} at ${track} — right on our pre-race simulation targets. Tidy haul of points.` }
  ],
  calculatedSad: [
    { id: 'dv-ks-1', text: (pos: number, track: string, weakness: string) => `P${pos} at ${track}. We lacked a bit of ${weakness.toLowerCase()} today. Data tells us where. Onwards.` },
    { id: 'dv-ks-2', text: (pos: number, track: string) => `P${pos} at ${track} — below our target window. Plenty of clear clues in the sector traces to fix before next round.` },
    { id: 'dv-ks-3', text: (pos: number, track: string, weakness: string) => `Tough read at ${track} (P${pos}). Need to sharpen our ${weakness.toLowerCase()} before qualifying next time out.` }
  ]
} as const

export const OFFSEASON_TRANSFER_BANK = {
  'factory-signing': [
    { id: 'tr-fs-1', headline: (d: string, _f: string, t: string) => `${d} signs factory deal with ${t}`, detail: (d: string, f: string, t: string, s: string) => `After strong pace in ${s}, ${d} leaves ${f} to lead ${t}'s programme on a multi-round works contract.` },
    { id: 'tr-fs-2', headline: (d: string, _f: string, t: string) => `${t} land ${d} on works contract`, detail: (d: string, f: string, t: string, s: string) => `${t} have pulled off a major coup in ${s}, tempting ${d} away from ${f} ahead of the new campaign.` },
    { id: 'tr-fs-3', headline: (d: string, _f: string, t: string) => `Works seat confirmed: ${d} joins ${t}`, detail: (d: string, f: string, t: string, s: string) => `Following weeks of paddock speculation, ${d} departs ${f} to spearhead ${t}'s ${s} title push.` },
    { id: 'tr-fs-4', headline: (d: string, _f: string, t: string) => `${d} inks lead-driver deal at ${t}`, detail: (d: string, f: string, t: string, s: string) => `${d} swaps ${f} for full factory backing at ${t} as the ${s} silly season heats up.` }
  ],
  promotion: [
    { id: 'tr-pr-1', headline: (d: string, _f: string, t: string) => `${d} promoted to ${t} for next campaign`, detail: (d: string, f: string, t: string) => `${t} have snapped up ${d} following a standout run with ${f}.` },
    { id: 'tr-pr-2', headline: (d: string, _f: string, t: string) => `Step up for ${d} as ${t} confirm seat`, detail: (d: string, f: string, t: string, s: string) => `Impressive ${s} form with ${f} earns ${d} a deserved graduation into ${t}'s garage.` },
    { id: 'tr-pr-3', headline: (d: string, _f: string, t: string) => `${t} promote ${d} into race seat`, detail: (d: string, f: string, t: string) => `After consistently outperforming expectations at ${f}, ${d} makes the jump to ${t}.` },
    { id: 'tr-pr-4', headline: (d: string, _f: string, t: string) => `${d} earns call-up to ${t}`, detail: (d: string, f: string, t: string, s: string) => `${t} moved quickly to secure ${d} from ${f} after watching their late-season ${s} pace.` }
  ],
  'rookie-callup': [
    { id: 'tr-rc-1', headline: (d: string, f: string, t: string) => `${t} call up ${d} from ${f}`, detail: (d: string, _f: string, t: string) => `${t} confirmed ${d} will step into their seat after impressing in testing.` },
    { id: 'tr-rc-2', headline: (d: string, _f: string, t: string) => `Fresh face at ${t}: ${d} gets the nod`, detail: (d: string, f: string, t: string, s: string) => `${t} have taken a bold swing for ${s}, bringing ${d} across from ${f} after a rapid winter test.` },
    { id: 'tr-rc-3', headline: (d: string, _f: string, t: string) => `${d} handed breakthrough seat at ${t}`, detail: (d: string, f: string, t: string) => `Standout simulator and test mileage convinced ${t} to draft ${d} out of ${f}.` },
    { id: 'tr-rc-4', headline: (d: string, _f: string, t: string) => `${t} back youth with ${d} signing`, detail: (d: string, f: string, t: string, s: string) => `${d} leaves ${f} to take up a full-time ${s} berth with ${t}.` }
  ],
  swap: [
    { id: 'tr-sw-1', headline: (d: string, f: string, t: string) => `Silly season: ${d} switches from ${f} to ${t}`, detail: (d: string, f: string, t: string) => `Paddock musical chairs: ${d} departs ${f} and joins ${t} ahead of the next championship.` },
    { id: 'tr-sw-2', headline: (d: string, _f: string, t: string) => `${d} makes surprise move to ${t}`, detail: (d: string, f: string, t: string, s: string) => `In a late twist to the ${s} driver market, ${d} leaves ${f} to link up with ${t}.` },
    { id: 'tr-sw-3', headline: (d: string, f: string, t: string) => `${d} trades ${f} overalls for ${t}`, detail: (d: string, f: string, t: string) => `Both parties agreed a fresh start was best, with ${d} moving straight from ${f} into ${t}'s awning.` },
    { id: 'tr-sw-4', headline: (d: string, _f: string, t: string) => `Paddock shuffle sends ${d} to ${t}`, detail: (d: string, f: string, t: string, s: string) => `${t} have completed their ${s} line-up by signing ${d} away from rivals ${f}.` }
  ]
} as const


export interface SupercarManufacturerSponsorCtx {
  manufacturerName: string
  brandName: string
  carName: string
  garageGrant: string
  garageFrom: string
  garageTo: string
}
export const SUPERCAR_MANUFACTURER_SPONSOR_BANK: readonly { id: string; subject: (c: SupercarManufacturerSponsorCtx) => string; body: (c: SupercarManufacturerSponsorCtx) => string }[] = [
  {
    id: 'sc-mfg-1',
    subject: (c) => `Official Sponsorship & Vehicle Allocation · ${c.brandName} (${c.carName})`,
    body: (c) => `Sweeping the National, European and International Hot Hatch titles did not go unnoticed at ${c.manufacturerName}. We are awarding you a complimentary ${c.carName} to headline your move into the Clubman Supercar Series, alongside ${c.garageGrant} to cover the upgrade from a ${c.garageFrom} to an ${c.garageTo}.`
  },
  {
    id: 'sc-mfg-2',
    subject: (c) => `${c.brandName} Customer Racing · Free ${c.carName} Allocation`,
    body: (c) => `Winning International Hot Hatch P1 after clearing National and European puts you straight onto our customer programme shortlist. ${c.manufacturerName} is placing a free ${c.carName} in your name for the Clubman Supercar Series, plus ${c.garageGrant} specifically earmarked for upgrading from ${c.garageFrom} to ${c.garageTo}.`
  },
  {
    id: 'sc-mfg-3',
    subject: (c) => `${c.manufacturerName} · Supercar Step-Up Allocation`,
    body: (c) => `Your clean sweep through the Hot Hatch ladder earned factory backing. Accept the formal allocation below to take delivery of a complimentary ${c.carName} for the Clubman Supercar Series, together with ${c.garageGrant} covering the ${c.garageFrom} to ${c.garageTo} garage step.`
  },
  {
    id: 'sc-mfg-4',
    subject: (c) => `Complimentary ${c.carName} & Garage Grant · ${c.brandName}`,
    body: (c) => `From grassroots front-drive to full supercar competition: ${c.manufacturerName} wants you in our colours for the Clubman Supercar Series. Sign below to claim your free ${c.carName} and the ${c.garageGrant} facility grant covering a ${c.garageFrom} to ${c.garageTo} upgrade.`
  }
]
