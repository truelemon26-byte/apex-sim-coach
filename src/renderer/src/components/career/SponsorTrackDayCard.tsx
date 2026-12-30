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
  return /* @__PURE__ */<div className="card" data-testid={`sponsor-track-day-${ev.id}`} style={{
    padding: compact ? 14 : 18,
    borderLeft: `4px solid ${ev.sponsorColour}`,
    background: due ? "rgba(255, 176, 32, 0.08)" : void 0
  }}> /* @__PURE__ */<div className="row spread" style={{
      gap: 10,
      flexWrap: "wrap",
      alignItems: "center"
    }}> /* @__PURE__ */<div className="row" style={{
        gap: 8,
        flexWrap: "wrap"
      }}> /* @__PURE__ */<Sparkles$1 size={15} color={ev.sponsorColour} /> /* @__PURE__ */<b style={{
          fontSize: compact ? 14 : 15.5
        }}>{ev.sponsorName} · {ev.title}</b> /* @__PURE__ */<span className="chip amber" style={{
          fontSize: 10
        }}>Obligatory Midweek Hospitality</span>{due && /* @__PURE__ */<span className="chip" style={{
          fontSize: 10,
          color: "var(--green)"
        }}>Due now</span>}</div> /* @__PURE__ */<span className="row dim" style={{
        gap: 5,
        fontSize: 12
      }}> /* @__PURE__ */<CalendarDays size={12} /> {fmtDay(ev.date, {
          weekday: "short",
          day: "numeric",
          month: "short"
        })}</span></div> /* @__PURE__ */<div className="dim" style={{
      fontSize: 12,
      marginTop: 6
    }}>{ev.hospitalityPackage}</div>{!compact && /* @__PURE__ */<p style={{
      fontSize: 13,
      lineHeight: 1.5,
      margin: "8px 0 0"
    }}>{ev.lore}</p>} /* @__PURE__ */<div className="row" style={{
      gap: 8,
      flexWrap: "wrap",
      marginTop: 10
    }}> /* @__PURE__ */<span className="chip">Rented car:  /* @__PURE__ */<b>{ev.car.name}</b> ({ev.car.category})</span> /* @__PURE__ */<span className="chip"> /* @__PURE__ */<Flag$1 size={11} /> {ev.track.name}</span> /* @__PURE__ */<span className="chip cyan">VIP target: {fmtLap$4(ev.targetLapSec)}</span> /* @__PURE__ */<span className="chip" style={{
        color: "var(--green)"
      }}>Payout: +{fmtCr(ev.baseFee)} (+{fmtCr(ev.targetBonus)} VIP bonus)</span></div> /* @__PURE__ */<div className="row" style={{
      gap: 8,
      marginTop: 12,
      flexWrap: "wrap"
    }}> /* @__PURE__ */<button className="btn sm primary" data-testid="launch-sponsor-track-day" disabled={!!acLaunch} onClick={() => void launchSponsorTrackDay(ev.id)}> /* @__PURE__ */<Rocket size={12} /> {launching ? "Running in Assetto Corsa…" : "Launch Hot Lap in Assetto Corsa"}</button> /* @__PURE__ */<button className="btn sm" data-testid="skip-sponsor-track-day" disabled={!!acLaunch} onClick={() => void skipSponsorTrackDay(ev.id)} title={`Skipping an obligatory sponsor track day incurs a ${fmtCr(ev.breachFine)} breach penalty and drops sponsor morale`}> /* @__PURE__ */<SkipForward size={12} /> Skip (−{fmtCr(ev.breachFine)} breach)</button></div></div>;
}
