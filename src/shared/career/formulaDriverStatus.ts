// @ts-nocheck
export /** A very strong signing: champion of the feeder series, a high overall score and clearly above the team's requirements. */
function isStrongSigning(i) {
  return i.championshipPosition === 1 && i.score.total >= 78 && i.score.reputation >= i.team.requirements.reputation + 10 && i.score.experience >= i.team.requirements.experience;
}
export function initialDriverStatus(teamId, strongSigning) {
  return {
    teamId,
    role: strongSigning ? "number-1" : "number-2",
    credit: strongSigning ? 3 : 0,
    roundsInRole: 0,
    history: []
  };
}
export var beat = (a, b, aDnf, bDnf) => {
  const aOut = aDnf || a == null;
  const bOut = bDnf || b == null;
  if (aOut && bOut) return 0;
  if (aOut) return -1;
  if (bOut) return 1;
  return a < b ? 1 : a > b ? -1 : 0;
};
/** Update the status after a round. Promotion needs sustained credit; the number 1 seat is held until credit falls clearly. */
export function updateDriverStatus(state, r) {
  let delta = 0;
  const notes = [];
  const race = beat(r.playerRace, r.teammateRace, r.playerDnf, r.teammateDnf);
  if (race > 0) {
    delta += 1.5;
    notes.push("beat teammate in the race");
  } else if (race < 0) {
    delta -= 1.5;
    notes.push("teammate finished ahead");
  }
  const quali = beat(r.playerQuali, r.teammateQuali);
  if (quali > 0) {
    delta += .75;
    notes.push("out-qualified teammate");
  } else if (quali < 0) {
    delta -= .75;
    notes.push("teammate out-qualified you");
  }
  if (r.teamTrust !== void 0) {
    if (r.teamTrust >= 70) {
      delta += .5;
      notes.push("team trust high");
    } else if (r.teamTrust <= 35) {
      delta -= .75;
      notes.push("team trust low");
    }
  }
  if (r.teammateIncident) {
    delta -= 1.5;
    notes.push("incident with teammate");
  }
  const credit = Math.max(-10, Math.min(10, Math.round((state.credit * .85 + delta) * 100) / 100));
  const roundsInRole = state.roundsInRole + 1;
  let role = state.role;
  if (roundsInRole >= 2) {
    if (role === "number-2" && credit >= 4) role = "number-1";else if (role === "number-1" && credit <= -3) role = "number-2";
  }
  if (role !== state.role) notes.push(role === "number-1" ? "promoted to number 1 driver" : "dropped to number 2 driver");
  return {
    teamId: state.teamId,
    role,
    credit,
    roundsInRole: role === state.role ? roundsInRole : 0,
    history: [...state.history, {
      round: r.round,
      role,
      credit,
      note: notes.join(", ") || "even with teammate"
    }].slice(-60)
  };
}
/** Strategy favour for the current status. Does not touch AI_LEVEL. */
export function teamStrategyFavour(role) {
  const n1 = role === "number-1";
  return {
    favoured: "number-1",
    playerIsFavoured: n1,
    priorityStrategy: n1 ? "player" : "teammate",
    teammateSupport: n1 ? "teammate-supports-player" : "player-supports-teammate",
    pitPriority: n1 ? "first" : "second",
    towPriority: n1 ? "player" : "teammate",
    summary: n1 ? "You are the number 1 driver: priority strategy, first pit stop and your teammate supports your race." : "You are the number 2 driver: the team favours your teammate, so beat them on track to take the number 1 seat."
  };
}
