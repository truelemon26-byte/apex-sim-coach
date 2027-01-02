// @ts-nocheck
import { ATTITUDE_ARCHETYPES } from './formulaTeams'
export var clamp100$1 = n => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
export var round1$1 = n => Math.round(n * 10) / 10;
export var NEUTRAL_STYLE$1 = {
  aggression: 50,
  smoothness: 50,
  braking: 50,
  trailBraking: 50,
  consistency: 50,
  racecraft: 50
};
export var finite$1 = a => (a ?? []).filter(v => Number.isFinite(v));
/** Normalise a pedal channel to 0–1 (some sources publish 0–100). */
export function pedal(a) {
  const v = finite$1(a);
  return v.reduce((m, x) => Math.max(m, x), 0) > 1.5 ? v.map(x => x / 100) : v;
}
export function mean$1(a) {
  return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
}
export function stdev$1(a) {
  if (a.length < 2) return 0;
  const m = mean$1(a);
  return Math.sqrt(mean$1(a.map(x => (x - m) ** 2)));
}
export function lapFeatures(lap) {
  const t = lap.trace ?? {};
  const brake = pedal(t.brake);
  const throttle = pedal(t.throttle);
  const steer = finite$1(t.steer);
  finite$1(t.speed);
  Math.min(brake.length || 1e400, throttle.length || 1e400, steer.length || 1e400);
  const f = {
    aggression: [],
    smoothness: [],
    braking: [],
    trail: [],
    lockWheel: 0
  };
  if (steer.length > 10) {
    const ds = [];
    const scale = Math.max(.2, steer.reduce((m, x) => Math.max(m, Math.abs(x)), 0));
    for (let i = 1; i < steer.length; i++) ds.push(Math.abs(steer[i] - steer[i - 1]) / scale);
    const rough = mean$1(ds);
    f.smoothness.push(clamp100$1(100 - rough * 2500));
  }
  if (throttle.length > 10) {
    const dt = [];
    for (let i = 1; i < throttle.length; i++) dt.push(Math.abs(throttle[i] - throttle[i - 1]));
    f.smoothness.push(clamp100$1(100 - mean$1(dt) * 1800));
  }
  if (brake.length > 10) {
    const peaks = [];
    const attacks = [];
    let trailSamples = 0;
    let brakeSamples = 0;
    let i = 0;
    while (i < brake.length) {
      if (brake[i] < .05) {
        i++;
        continue;
      }
      const start = i;
      let peak = 0;
      let peakAt = i;
      while (i < brake.length && brake[i] >= .05) {
        if (brake[i] > peak) {
          peak = brake[i];
          peakAt = i;
        }
        if (steer.length > i && brake[i] > .1 && brake[i] < .85) {
          if (Math.abs(steer[i]) / steer.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-4) > .25) trailSamples++;
        }
        brakeSamples++;
        i++;
      }
      peaks.push(peak);
      attacks.push((peakAt - start) / Math.max(1, brake.length) * 1e3);
    }
    if (peaks.length) {
      const peak = mean$1(peaks);
      const attack = mean$1(attacks);
      f.braking.push(clamp100$1(peak * 70 + clamp100$1(60 - attack * 12) * .3));
    }
    if (brakeSamples) f.trail.push(clamp100$1(trailSamples / brakeSamples * 220));
  }
  const maxBrakeG = lap.stats?.maxBrakeG;
  if (maxBrakeG && maxBrakeG > 0) f.braking.push(clamp100$1(maxBrakeG / 5.5 * 100));
  const lock = finite$1(t.lockup);
  const spin = finite$1(t.wheelspin);
  const frac = a => a.length ? a.filter(x => Math.abs(x) > .1).length / a.length : 0;
  let aggr = 40;
  let signals = 0;
  if (lock.length) {
    aggr += frac(lock) * 400;
    signals++;
  }
  if (spin.length) {
    aggr += frac(spin) * 400;
    signals++;
  }
  const slip = finite$1(t.slipAngle);
  if (slip.length) {
    aggr += clamp100$1(mean$1(slip.map(Math.abs)) * 6) * .25;
    signals++;
  }
  if ((lap.maxWheelsOut ?? 0) >= 3 || (lap.cuts ?? 0) > 0) {
    aggr += 10 + (lap.cuts ?? 0) * 4;
    signals++;
  }
  if (lap.stats?.wheelsOutSamples && lap.stats.samples) {
    aggr += lap.stats.wheelsOutSamples / lap.stats.samples * 300;
    signals++;
  }
  if (brake.length > 10) {
    aggr += (mean$1(brake.filter(b => b > .05)) - .5) * 40;
    signals++;
  }
  if (signals) f.aggression.push(clamp100$1(aggr));
  return f;
}
export function consistencyFrom(sessions, laps) {
  const spreads = [];
  for (const s of sessions) {
    const times = s.laps.filter(l => l.valid !== false && l.kind !== "out" && l.kind !== "in" && (l.time ?? 0) > 0).map(l => l.time);
    if (times.length >= 3) {
      const best = Math.min(...times);
      const close = times.filter(x => x <= best * 1.07);
      if (close.length >= 2) spreads.push(stdev$1(close) / best);
    } else if (s.spread && s.best) spreads.push(s.spread / s.best);
  }
  if (!spreads.length) {
    const times = laps.filter(l => l.valid !== false && (l.time ?? 0) > 0).map(l => l.time);
    if (times.length >= 3) {
      const best = Math.min(...times);
      spreads.push(stdev$1(times.filter(x => x <= best * 1.07)) / best);
    }
  }
  if (!spreads.length) return null;
  return clamp100$1(100 - mean$1(spreads) * 2500);
}
export function racecraftFrom(sessions, laps) {
  const parts = [];
  for (const s of sessions) {
    if (s.kind !== "race") continue;
    const start = s.gridPosition ?? s.laps.find(l => l.stats?.positionStart)?.stats?.positionStart;
    const end = s.position ?? [...s.laps].reverse().find(l => l.stats?.positionEnd)?.stats?.positionEnd;
    if (start && end) parts.push(clamp100$1(50 + (start - end) * 8));
    if (s.clean === true) parts.push(75);
    if (s.clean === false) parts.push(35);
    if (s.incidents) parts.push(clamp100$1(60 - s.incidents * 15));
  }
  const cuts = laps.reduce((n, l) => n + (l.cuts ?? 0), 0);
  if (laps.length) parts.push(clamp100$1(70 - cuts / laps.length * 60));
  return parts.length ? mean$1(parts) : null;
}
/** Build the driving style profile from recorded sessions (practice, qualifying and races). */
export function drivingStyleFromTelemetry(sessions) {
  const laps = sessions.flatMap(s => s.laps).filter(l => l.kind !== "out" && l.kind !== "in");
  const feats = laps.map(lapFeatures);
  const pick = k => {
    const v = feats.flatMap(f => f[k]);
    return v.length ? mean$1(v) : null;
  };
  const aggr = pick("aggression");
  const smooth = pick("smoothness");
  const braking = pick("braking");
  const trail = pick("trail");
  const consistency = consistencyFrom(sessions, laps);
  const racecraft = racecraftFrom(sessions, laps);
  const style = {
    aggression: round1$1(aggr ?? NEUTRAL_STYLE$1.aggression),
    smoothness: round1$1(smooth ?? NEUTRAL_STYLE$1.smoothness),
    braking: round1$1(braking ?? NEUTRAL_STYLE$1.braking),
    trailBraking: round1$1(trail ?? NEUTRAL_STYLE$1.trailBraking),
    consistency: round1$1(consistency ?? NEUTRAL_STYLE$1.consistency),
    racecraft: round1$1(racecraft ?? NEUTRAL_STYLE$1.racecraft)
  };
  const known = [aggr, smooth, braking, trail, consistency, racecraft].filter(x => x !== null).length;
  return {
    style,
    brakingStyle: brakingStyleLabel(style),
    lapsUsed: laps.length,
    confidence: Math.round(known / 6 * (laps.length ? 1 : 0) * 100) / 100
  };
}
export function brakingStyleLabel(s) {
  if (s.trailBraking >= 60) return "trail-braker";
  if (s.braking >= 66) return "late-braker";
  if (s.braking <= 35) return "early-braker";
  return "balanced-braker";
}
/** Blend a stored profile with a new one (exponential moving average) so the profile settles over a career. */
export function blendStyle(prev, next, weight = .35) {
  if (!prev) return {
    ...next
  };
  const w = Math.max(0, Math.min(1, weight));
  const b = (a, c) => round1$1(a * (1 - w) + c * w);
  return {
    aggression: b(prev.aggression, next.aggression),
    smoothness: b(prev.smoothness, next.smoothness),
    braking: b(prev.braking, next.braking),
    trailBraking: b(prev.trailBraking, next.trailBraking),
    consistency: b(prev.consistency, next.consistency),
    racecraft: b(prev.racecraft, next.racecraft)
  };
}
export var STYLE_WEIGHTS = {
  aggression: .2,
  smoothness: .18,
  braking: .14,
  trailBraking: .1,
  consistency: .2,
  racecraft: .18
};
/** 0–100: how closely a driver's style matches a team's preferred style. */
export function styleMatch(driver, team) {
  let diff = 0;
  for (const k of Object.keys(STYLE_WEIGHTS)) diff += Math.abs(driver[k] - team[k]) * STYLE_WEIGHTS[k];
  return round1$1(clamp100$1(100 - diff * 1.25));
}
export var TONE_EFFECT = {
  "own-it": {
    professionalism: 10,
    loyalty: 4
  },
  "blame-car": {
    professionalism: -8,
    loyalty: -8
  },
  "blame-crew": {
    professionalism: -8,
    loyalty: -12
  },
  "sponsor-plug": {
    openness: 4,
    loyalty: 2
  },
  technical: {
    professionalism: 8,
    openness: -2
  },
  "mind-games": {
    fire: 10,
    confidence: 6,
    loyalty: -3
  },
  "trash-talk": {
    fire: 14,
    confidence: 6,
    professionalism: -6,
    openness: 6
  },
  deflect: {
    openness: -10,
    professionalism: -2
  },
  "contradict-stewards": {
    fire: 8,
    professionalism: -10
  },
  humble: {
    professionalism: 6,
    loyalty: 4,
    confidence: -4,
    fire: -4
  },
  bold: {
    confidence: 12,
    openness: 4
  },
  diplomatic: {
    professionalism: 5,
    loyalty: 5,
    fire: -6,
    openness: -2
  }
};
export function attitudeLabel(a) {
  if (a.fire >= 65) return "fiery";
  if (a.openness <= 32 && a.confidence < 60) return "reserved";
  if (a.openness >= 75 && a.fire >= 45) return "outspoken";
  if (a.loyalty >= 75 && a.professionalism >= 60) return "loyal-team-player";
  if (a.confidence >= 72 && a.fire < 60) return "confident";
  return "professional";
}
export function attitudeFromPress(input) {
  const a = {
    professionalism: 60,
    loyalty: 55,
    confidence: 50,
    fire: 25,
    openness: 50
  };
  const tones = input.tones.slice(-24);
  tones.forEach((tone, i) => {
    const e = TONE_EFFECT[tone];
    if (!e) return;
    const w = .5 + .5 * ((i + 1) / tones.length);
    for (const k of Object.keys(e)) a[k] += (e[k] ?? 0) * w;
  });
  const m = input.meters ?? {};
  if (input.reputation !== void 0) {
    a.confidence += (input.reputation - 50) * .2;
    a.professionalism += (input.reputation - 50) * .15;
  }
  if (m.teamTrust !== void 0) a.loyalty += (m.teamTrust - 50) * .4;
  if (m.pressRep !== void 0) {
    a.professionalism += (m.pressRep - 50) * .2;
    a.openness += (m.pressRep - 50) * .1;
  }
  if (m.rivalIntensity !== void 0) a.fire += (m.rivalIntensity - 30) * .25;
  const out = {
    professionalism: round1$1(clamp100$1(a.professionalism)),
    loyalty: round1$1(clamp100$1(a.loyalty)),
    confidence: round1$1(clamp100$1(a.confidence)),
    fire: round1$1(clamp100$1(a.fire)),
    openness: round1$1(clamp100$1(a.openness))
  };
  return {
    ...out,
    label: attitudeLabel(out)
  };
}
/** 0–100: how well a driver's attitude fits the attitude a team prefers. */
export function attitudeMatch(driver, preferred) {
  const p = ATTITUDE_ARCHETYPES[preferred];
  const diff = mean$1(["professionalism", "loyalty", "confidence", "fire", "openness"].map(k => Math.abs(driver[k] - p[k])));
  const labelBonus = driver.label === preferred ? 8 : 0;
  return round1$1(clamp100$1(100 - diff * 1.4 + labelBonus));
}
