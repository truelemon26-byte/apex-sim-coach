// @ts-nocheck
import { fmtDay } from '../../../../shared/career/conditions'
import { fmtCr, useCareer } from '../../lib/career'
import { CalendarDays, Flag$1, Rocket, SkipForward, Sparkles$1 } from 'lucide-react'
export var fmtLap$4 = s => {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};
export function SponsorTrackDayCard({
  ev,
  due,
  compact = false
}) {
  const {
    launchSponsorTrackDay,
    skipSponsorTrackDay,
    acLaunch
  } = useCareer();
  const launching = acLaunch?.sponsorTrackDayId === ev.id;
  return <div className="card" data-testid={`sponsor-track-day-${ev.id}`} style={{
    padding: compact ? 14 : 18,
    borderLeft: `4px solid ${ev.sponsorColour}`,
    background: due ? "rgba(255, 176, 32, 0.08)" : void 0
  }}> <div className="row spread" style={{
      gap: 10,
      flexWrap: "wrap",
      alignItems: "center"
    }}> <div className="row" style={{
        gap: 8,
        flexWrap: "wrap"
      }}> <Sparkles$1 size={15} color={ev.sponsorColour} /> <b style={{
          fontSize: compact ? 14 : 15.5
        }}>{ev.sponsorName} · {ev.title}</b> <span className="chip amber" style={{
          fontSize: 10
        }}>Obligatory Midweek Hospitality</span>{due && <span className="chip" style={{
          fontSize: 10,
          color: "var(--green)"
        }}>Due now</span>}</div> <span className="row dim" style={{
        gap: 5,
        fontSize: 12
      }}> <CalendarDays size={12} /> {fmtDay(ev.date, {
          weekday: "short",
          day: "numeric",
          month: "short"
        })}</span></div> <div className="dim" style={{
      fontSize: 12,
      marginTop: 6
    }}>{ev.hospitalityPackage}</div>{!compact && <p style={{
      fontSize: 13,
      lineHeight: 1.5,
      margin: "8px 0 0"
    }}>{ev.lore}</p>} <div className="row" style={{
      gap: 8,
      flexWrap: "wrap",
      marginTop: 10
    }}> <span className="chip">Rented car:  <b>{ev.car.name}</b> ({ev.car.category})</span> <span className="chip"> <Flag$1 size={11} /> {ev.track.name}</span> <span className="chip cyan">VIP target: {fmtLap$4(ev.targetLapSec)}</span> <span className="chip" style={{
        color: "var(--green)"
      }}>Payout: +{fmtCr(ev.baseFee)} (+{fmtCr(ev.targetBonus)} VIP bonus)</span></div> <div className="row" style={{
      gap: 8,
      marginTop: 12,
      flexWrap: "wrap"
    }}> <button className="btn sm primary" data-testid="launch-sponsor-track-day" disabled={!!acLaunch} onClick={() => void launchSponsorTrackDay(ev.id)}> <Rocket size={12} /> {launching ? "Running in Assetto Corsa…" : "Launch Hot Lap in Assetto Corsa"}</button> <button className="btn sm" data-testid="skip-sponsor-track-day" disabled={!!acLaunch} onClick={() => void skipSponsorTrackDay(ev.id)} title={`Skipping an obligatory sponsor track day incurs a ${fmtCr(ev.breachFine)} breach penalty and drops sponsor morale`}> <SkipForward size={12} /> Skip (−{fmtCr(ev.breachFine)} breach)</button></div></div>;
}
