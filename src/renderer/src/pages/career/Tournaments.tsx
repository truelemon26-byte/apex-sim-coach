// @ts-nocheck
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { careerCarById } from '../../../../shared/career/catalog'
import { chooseCupCar, cupInvite, cupOf, findCupRound } from '../../../../shared/career/cup'
import { carBrand } from '../../../../shared/career/dealerBrands'
import { ENDURANCE_CUPS, activeEndurance, enduranceCupById, enduranceEligible, endurancePitWindows, ownedEnduranceCars, settleEnduranceRound, startEndurance } from '../../../../shared/career/endurance'
import { ENDURANCE_TROPHY, VINTAGE_PODIUM_TROPHIES, VINTAGE_SEASON_TROPHIES } from '../../../../shared/career/bundledTrophies'
import { MAKER_CLUBS, clubProgress } from '../../../../shared/career/makerClubs'
import { allCareerCars } from '../../../../shared/career/mapping'
import { OFFROAD_4X4_SERIES, TRANSIT_SERIES, activeOffroad4x4, activeTransit, offroad4x4Eligible, ownedOffroad4x4Cars, ownedTransitCars, settleOffroad4x4Round, settleTransitRound, specForSpecialRound, startOffroad4x4, startTransit, transitEligible } from '../../../../shared/career/specialSeries'
import { STOCK_TRACKS } from '../../../../shared/career/tracks'
import { VINTAGE_CUPS, activeVintage, ownedEraCars, settleVintageRound, startVintage, vintageCupById, vintageEligible, vintageWon } from '../../../../shared/career/vintage'
import { BRAND_HERO_GRID, BrandHero } from '../../components/career/BrandHero'
import { CarPhoto, TrackPhoto, imgUrl, useTrackMedia } from '../../components/career/media'
import { TrophyStill } from '../../components/career/trophies'
import { acEnv, installedAcCars } from '../../lib/acCareer'
import { api } from '../../lib/api'
import { fmtCr, useCareer } from '../../lib/career'
import { activeCup, cupOptionsNow } from '../../lib/cup'
import { useCalm } from '../../lib/motion'
import { useApp } from '../../lib/store'
import { CupPage } from './Cup'
import { useCtx } from './ctx'
import { tournamentHero } from '../../lib/tournamentHeroes'
import { ChevronLeft, Flag, Lock, Trophy } from 'lucide-react'
/** Club hero that hosts the invite cup: the manufacturer of the cup car (VW Club for Volkswagen), else the cup's own series hero. */
function inviteCupClub(st, series, carId) {
  const car = carId ? allCareerCars(st.modList).find(c => c.id === carId) ?? careerCarById(carId) : void 0;
  const brand = car ? carBrand(car) : series === "vwclub" ? "Volkswagen" : void 0;
  if (brand === "Volkswagen") return "vwclub";
  const club = brand ? MAKER_CLUBS.find(c => c.brand === brand) : void 0;
  if (club) return club.id;
  return series === "vwclub" ? "vwclub" : null;
}
/** The club hero the invite cup currently belongs to (running cup, else this season's invitation), or null. */
export function currentInviteClub(st) {
  const cup = activeCup(st);
  if (cup) return inviteCupClub(st, cup.series, cup.car.carId);
  const inv = cupInvite(st, cupOptionsNow());
  if (!inv.series || inv.state === "off" || inv.state === "none") return null;
  const pick = chooseCupCar(st, inv.series, {
    cars: allCareerCars(st.modList),
    installed: installedAcCars()
  });
  return inviteCupClub(st, inv.series, pick.ok ? pick.choice.carId : void 0);
}
export function Tournaments() {
  const {
    st
  } = useCareer();
  const {
    sel
  } = useCtx();
  const [view, setView] = useState({
    kind: "home"
  });
  useEffect(() => {
    if (!sel) return;
    const found = findCupRound(st, sel);
    if (!found) return;
    const club = inviteCupClub(st, found.cup.series, found.cup.car.carId);
    setView(club ? {
      kind: "maker",
      id: club
    } : {
      kind: "cup"
    });
  }, [sel]);
  const back = view.kind === "decade" ? {
    kind: "vintage"
  } : view.kind === "endurance-cup" ? {
    kind: "endurance"
  } : view.kind === "maker" ? {
    kind: "cup"
  } : {
    kind: "home"
  };
  return /* @__PURE__ */<div data-testid="tournaments-page"> /* @__PURE__ */<AnimatePresence mode="wait"> /* @__PURE__ */<motion.div initial={{
        opacity: 0,
        x: 28
      }} animate={{
        opacity: 1,
        x: 0
      }} exit={{
        opacity: 0,
        x: -18
      }} transition={{
        duration: .28
      }}>{view.kind !== "home" && /* @__PURE__ */<button className="btn sm" style={{
          marginBottom: 12
        }} onClick={() => setView(back)}> /* @__PURE__ */<ChevronLeft size={14} /> Back</button>}{view.kind === "home" && /* @__PURE__ */<Home onOpen={setView} />}{view.kind === "cup" && /* @__PURE__ */<ClubmanMenu onOpen={setView} />}{view.kind === "vintage" && /* @__PURE__ */<VintageMenu onOpen={id => setView({
          kind: "decade",
          id
        })} />}{view.kind === "decade" && /* @__PURE__ */<DecadeMenu id={view.id} />}{view.kind === "maker" && /* @__PURE__ */<MakerDetail id={view.id} />}{view.kind === "endurance" && /* @__PURE__ */<EnduranceMenu onOpen={id => setView({
          kind: "endurance-cup",
          id
        })} />}{view.kind === "endurance-cup" && /* @__PURE__ */<EnduranceCupMenu id={view.id} />}{view.kind === "transit" && /* @__PURE__ */<SpecialTournamentMenu series={TRANSIT_SERIES} />}{view.kind === "offroad4x4" && /* @__PURE__ */<SpecialTournamentMenu series={OFFROAD_4X4_SERIES} />}</motion.div></AnimatePresence></div>;
}
export function Home({
  onOpen
}) {
  const {
    st
  } = useCareer();
  const cup = cupInvite(st);
  const vintageOpen = VINTAGE_CUPS.some(c => vintageEligible(st, c.id).ok);
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 14
  }}> /* @__PURE__ */<SeriesHero heroKey="hero-cup" testid="hero-cup" kicker="Identical cars" title="Clubman Cup" line={cup.state === "pending" || activeCup(st) ? "Entry open" : "Manufacturer clubs"} colour="#ff2d55" trackName="Brands Hatch" onClick={() => onOpen({
      kind: "cup"
    })} /> /* @__PURE__ */<SeriesHero heroKey="hero-vintage" testid="hero-vintage" kicker="1950s to 1990s" title="Vintage Cup" line={vintageOpen ? "A decade cup is open" : "Own a car from the decade"} colour="#d6b25e" trackName="Monza" onClick={() => onOpen({
      kind: "vintage"
    })} /> /* @__PURE__ */<SeriesHero heroKey="hero-endurance" testid="hero-endurance" kicker="BTCC and GT" title="Endurance Series" line="24, 48 and 72 hour cups · pit every hour" colour="#c084fc" trackName="Spa" onClick={() => onOpen({
      kind: "endurance"
    })} /> /* @__PURE__ */<SeriesHero heroKey="hero-transit" testid="hero-transit" kicker={TRANSIT_SERIES.kicker} title={TRANSIT_SERIES.name} classBadge={TRANSIT_SERIES.classBadge} line={activeTransit(st) ? "Series underway" : transitEligible(st).ok ? "Entry open" : "Own a Ford Transit van"} colour={TRANSIT_SERIES.colour} trackName={TRANSIT_SERIES.heroTrackName} onClick={() => onOpen({
      kind: "transit"
    })} /> /* @__PURE__ */<SeriesHero heroKey="hero-offroad4x4" testid="hero-offroad4x4" kicker={OFFROAD_4X4_SERIES.kicker} title={OFFROAD_4X4_SERIES.name} classBadge={OFFROAD_4X4_SERIES.classBadge} line={activeOffroad4x4(st) ? "Series underway" : offroad4x4Eligible(st).ok ? "Entry open" : "Own a 4x4 pickup or SUV"} colour={OFFROAD_4X4_SERIES.colour} trackName={OFFROAD_4X4_SERIES.heroTrackName} onClick={() => onOpen({
      kind: "offroad4x4"
    })} /></div>;
}
export function SeriesHero({
  title,
  kicker,
  line,
  colour,
  onClick,
  testid,
  trackName,
  compact,
  classBadge,
  heroKey
}) {
  const calm = useCalm();
  const media = useTrackMedia(STOCK_TRACKS.find(t => trackName && t.name.toLowerCase().includes(trackName.toLowerCase())) ?? STOCK_TRACKS[0]);
  const hero = tournamentHero(heroKey ?? testid);
  const preview = hero ?? media.preview;
  return /* @__PURE__ */<motion.button data-testid={testid} onClick={onClick} whileHover={calm ? void 0 : {
    scale: 1.01
  }} whileTap={{
    scale: .985
  }} style={{
    position: "relative",
    display: "block",
    width: "100%",
    height: compact ? 148 : 240,
    padding: 0,
    border: "1px solid var(--line)",
    borderRadius: 18,
    overflow: "hidden",
    cursor: "pointer",
    color: "#fff",
    textAlign: "left",
    background: "#0b0d13"
  }}>{preview && /* @__PURE__ */<motion.img src={hero ?? imgUrl(media.preview)} alt="" animate={calm ? void 0 : {
      scale: [1.04, 1.1, 1.04]
    }} transition={{
      duration: 16,
      repeat: 1e400,
      ease: "easeInOut"
    }} style={{
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      objectFit: "cover"
    }} />}{media.outline && /* @__PURE__ */<img src={imgUrl(media.outline)} alt="" style={{
      position: "absolute",
      right: 28,
      bottom: 18,
      height: 78,
      opacity: .9,
      filter: "invert(1)"
    }} />} /* @__PURE__ */<div style={{
      position: "absolute",
      inset: 0,
      background: "linear-gradient(90deg, rgba(5,6,10,0.62), rgba(5,6,10,0.05) 68%)"
    }} />{classBadge && /* @__PURE__ */<span data-testid={testid + "-class-badge"} className="chip" style={{
      position: "absolute",
      top: 14,
      right: 16,
      zIndex: 2,
      fontSize: 11,
      fontWeight: 800,
      color: colour,
      borderColor: colour,
      background: "rgba(10,12,20,0.82)"
    }}>{classBadge}</span>} /* @__PURE__ */<div style={{
      position: "absolute",
      left: 22,
      bottom: 18,
      right: 22
    }}> /* @__PURE__ */<div className="eyebrow" style={{
        color: colour
      }}>{kicker}</div> /* @__PURE__ */<div style={{
        fontSize: compact ? 28 : 42,
        fontWeight: 900,
        letterSpacing: "-0.03em",
        lineHeight: .95
      }}>{title}</div> /* @__PURE__ */<div style={{
        marginTop: 8,
        fontSize: 13,
        opacity: .85
      }}>{line}</div></div></motion.button>;
}
export function ClubmanMenu({
  onOpen
}) {
  const {
    st
  } = useCareer();
  const clubs = [{
    id: "vwclub",
    short: "VW Club",
    brand: "Volkswagen",
    colour: "#35f29a",
    cars: []
  }, ...MAKER_CLUBS];
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 12
  }} data-testid="clubman-menu">{currentInviteClub(st) === null && (activeCup(st) || cupOf(st).seasons.length > 0 || ["pending", "declined", "late", "accepted"].includes(cupInvite(st, cupOptionsNow()).state)) && /* @__PURE__ */<div data-testid="clubman-invite-cup"> /* @__PURE__ */<CupPage embedded /></div>} /* @__PURE__ */<div style={BRAND_HERO_GRID} data-testid="maker-menu">{clubs.map((c, i) => {
        const cars = c.id === "vwclub" ? allCareerCars(st.modList).filter(car => car.series === "vwclub").map(car => car.id) : c.cars;
        const p = clubProgress(st, c.id, cars);
        return /* @__PURE__ */<BrandHero id={c.id} brand={c.brand} title={c.short} line={p.open ? "Invitation earned" : "Locked"} colour={c.colour} locked={!p.open} delay={i * .03} testid={"maker-" + c.id} onClick={() => onOpen({
          kind: "maker",
          id: c.id
        })} />;
      })}</div></div>;
}
export function VintageMenu({
  onOpen
}) {
  const {
    st
  } = useCareer();
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 12
  }} data-testid="vintage-menu"> /* @__PURE__ */<div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: 10
    }}>{VINTAGE_CUPS.map((cup, i) => /* @__PURE__ */<DecadeHero cup={cup} delay={i * .05} onClick={() => onOpen(cup.id)} owned={ownedEraCars(st, cup.id).length > 0} won={vintageWon(st, cup.id)} />)}</div> /* @__PURE__ */<div className="row" style={{
      gap: 8,
      flexWrap: "wrap"
    }} data-testid="vintage-trophy-slots">{VINTAGE_CUPS.map(cup => /* @__PURE__ */<span className="chip" style={{
        opacity: vintageWon(st, cup.id) ? 1 : .45
      }}> /* @__PURE__ */<Trophy size={12} /> {cup.name}</span>)}</div></div>;
}
export function DecadeArt({
  name
}) {
  const media = useTrackMedia(STOCK_TRACKS.find(t => t.folder === name) ?? STOCK_TRACKS[0]);
  if (!media.preview) return null;
  return /* @__PURE__ */<img src={imgUrl(media.preview)} alt="" style={{
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover"
  }} />;
}
export function DecadeHero({
  cup,
  onClick,
  owned,
  won,
  delay
}) {
  const calm = useCalm();
  return /* @__PURE__ */<motion.button data-testid={"decade-" + cup.id} onClick={onClick} initial={calm ? false : {
    opacity: 0,
    y: 12
  }} animate={{
    opacity: 1,
    y: 0
  }} transition={{
    delay
  }} whileHover={calm ? void 0 : {
    y: -4
  }} style={{
    position: "relative",
    height: 168,
    borderRadius: 16,
    overflow: "hidden",
    border: "1px solid var(--line)",
    cursor: "pointer",
    color: "#fff",
    textAlign: "left",
    background: `linear-gradient(145deg, ${cup.colour}66, #10131b)`
  }}>{tournamentHero(cup.id) ? /* @__PURE__ */<img src={tournamentHero(cup.id)} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : /* @__PURE__ */<DecadeArt name={cup.tracks[0]?.folder} />} /* @__PURE__ */<div style={{
      position: "absolute",
      inset: 0,
      padding: 14,
      display: "flex",
      flexDirection: "column",
      justifyContent: "flex-end",
      background: "linear-gradient(180deg, transparent, rgba(5,6,10,0.78))"
    }}> /* @__PURE__ */<div className="eyebrow">{cup.years}</div> /* @__PURE__ */<div style={{
        fontSize: 26,
        fontWeight: 900
      }}>{cup.name}</div> /* @__PURE__ */<div className="row" style={{
        gap: 6,
        marginTop: 6
      }}>{owned ? /* @__PURE__ */<Flag size={13} /> : /* @__PURE__ */<Lock size={13} />} /* @__PURE__ */<span style={{
          fontSize: 12
        }}>{won ? "Won" : owned ? "Car owned" : "Need a car"}</span></div></div></motion.button>;
}
export function DecadeMenu({
  id
}) {
  const {
    st,
    act
  } = useCareer();
  const cup = vintageCupById(id);
  const gate = vintageEligible(st, cup.id);
  const owned = ownedEraCars(st, cup.id);
  const lib = useApp(s => s.carLibrary);
  const tracks = useApp(s => s.library.entries);
  const catalog = useMemo(() => allCareerCars(st.modList), [st.modList]);
  const running = activeVintage(st);
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 14
  }} data-testid={"decade-menu-" + cup.id}> /* @__PURE__ */<SeriesHero heroKey={cup.id} testid="decade-hero" kicker={cup.years + " · " + cup.driver} title={cup.name} line={gate.reason} colour={cup.colour} trackName={cup.tracks[0]?.name} onClick={() => {}} /> /* @__PURE__ */<div className="row" style={{
      gap: 8,
      flexWrap: "wrap"
    }}>{owned.map(c => /* @__PURE__ */<span className="chip green">{c.name}</span>)}{!owned.length && /* @__PURE__ */<span className="chip amber">No {cup.years} car in the garage</span>}</div> /* @__PURE__ */<NeedGrid title="Cars" items={cup.cars} catalog={catalog} installed={n => lib.cars.some(c => c.sim === "ac" && c.name.toLowerCase().includes(n.toLowerCase()))} /> /* @__PURE__ */<NeedGrid title="Tracks" items={cup.tracks} installed={n => tracks.some(t => t.sim === "ac" && t.name.toLowerCase().includes(n.toLowerCase()))} />{!gate.ok && gate.reason.startsWith("Clashes with") && /* @__PURE__ */<div className="chip amber" data-testid="tournament-clash-reason" style={{
      whiteSpace: "normal",
      justifySelf: "start"
    }}>{gate.reason}</div>} /* @__PURE__ */<button className="btn primary" data-testid="vintage-enter" disabled={!gate.ok} onClick={() => act(s => startVintage(s, cup.id), {
      ok: cup.name + " entered."
    })}>{gate.ok ? "Enter " + cup.name : "Entry locked"}</button>{running?.decade === cup.id && /* @__PURE__ */<VintageRounds seasonId={running.id} />} /* @__PURE__ */<div data-testid="vintage-trophies" style={{
      display: "grid",
      gap: 8
    }}> /* @__PURE__ */<div className="eyebrow">Vintage trophies</div> /* @__PURE__ */<div className="row" style={{
        gap: 10,
        flexWrap: "wrap"
      }}>{[1, 2, 3].map(p => /* @__PURE__ */<div style={{
          textAlign: "center"
        }}> /* @__PURE__ */<TrophyStill still={VINTAGE_PODIUM_TROPHIES[p].still} alt={VINTAGE_PODIUM_TROPHIES[p].name} size={64} /> /* @__PURE__ */<div className="dim" style={{
            fontSize: 11
          }}>{VINTAGE_PODIUM_TROPHIES[p].name}</div></div>)} /* @__PURE__ */<div style={{
          textAlign: "center"
        }}> /* @__PURE__ */<TrophyStill still={VINTAGE_SEASON_TROPHIES[cup.id].still} alt={VINTAGE_SEASON_TROPHIES[cup.id].name} size={64} /> /* @__PURE__ */<div className="dim" style={{
            fontSize: 11
          }}>{VINTAGE_SEASON_TROPHIES[cup.id].name}</div></div></div></div></div>;
}
export function VintageRounds({
  seasonId
}) {
  const {
    st,
    act
  } = useCareer();
  const season = st.vintage?.seasons.find(s => s.id === seasonId);
  if (!season) return null;
  const next = season.rounds.find(r => r.status !== "done");
  return /* @__PURE__ */<div data-testid="vintage-rounds" style={{
    display: "grid",
    gap: 8
  }}> /* @__PURE__ */<div className="chip green">This cup is underway · {season.rounds.filter(r => r.status === "done").length} / {season.rounds.length} rounds</div>{season.rounds.map(r => /* @__PURE__ */<div className="row spread" style={{
      gap: 8,
      padding: "8px 10px",
      borderRadius: 10,
      border: "1px solid var(--line)"
    }}> /* @__PURE__ */<span>Round {r.index} · {r.track.name}{r.laps ? ` · ${r.laps} lap${r.laps === 1 ? "" : "s"}` : ""}{r.position ? ` · P${r.position}` : ""}</span>{next?.id === r.id && /* @__PURE__ */<span className="row" style={{
        gap: 6
      }}>{[1, 2, 3, 4].map(p => /* @__PURE__ */<button className="btn sm" data-testid={`vintage-finish-${p}`} onClick={() => act(s => settleVintageRound(s, r.id, p), {
          ok: `Round ${r.index} recorded as P${p}.`
        })}>P{p}</button>)}</span>}</div>)}</div>;
}
export function NeedGrid({
  title,
  items,
  installed,
  catalog
}) {
  const {
    st
  } = useCareer();
  if (!items.length) return /* @__PURE__ */<div className="dim" style={{
    fontSize: 13
  }}>{title}: a car from this decade has to be owned. No catalogue car from these years is listed yet.</div>;
  return /* @__PURE__ */<div> /* @__PURE__ */<div className="eyebrow" style={{
      marginBottom: 8
    }}>{title}</div> /* @__PURE__ */<div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 10
    }}>{items.map(item => {
        const car = item.carId ? catalog?.find(c => c.id === item.carId) : void 0;
        const track = item.folder ? STOCK_TRACKS.find(t => t.folder === item.folder && (!item.layout || t.layout === item.layout)) : void 0;
        const have = item.kind === "car" ? installed(item.name) || !!item.carId && st.cars.some(c => c.carId === item.carId) : installed(item.name);
        return /* @__PURE__ */<div className="card" style={{
          padding: 8
        }}>{car ? /* @__PURE__ */<CarPhoto car={car} link={st.links[car.id]} width="100%" height={92} label={false} /> : track ? /* @__PURE__ */<TrackPhoto track={track} height={92} label={false} /> : /* @__PURE__ */<div style={{
            height: 92,
            borderRadius: 12,
            display: "grid",
            placeItems: "center",
            background: "#12151e",
            fontWeight: 800,
            padding: 8,
            textAlign: "center"
          }}>{item.name}</div>} /* @__PURE__ */<div style={{
            fontWeight: 800,
            fontSize: 12.5,
            marginTop: 6
          }}>{item.name}</div> /* @__PURE__ */<div className="row spread" style={{
            marginTop: 4
          }}> /* @__PURE__ */<span className="dim" style={{
              fontSize: 11
            }}>{item.discipline}</span>{have ? /* @__PURE__ */<span className="chip green" style={{
              fontSize: 10
            }}>Ready</span> : item.url ? /* @__PURE__ */<a href={item.url} target="_blank" rel="noreferrer" style={{
              fontSize: 11,
              color: "var(--cyan)"
            }}>Install</a> : /* @__PURE__ */<span className="chip" style={{
              fontSize: 10
            }}>Needed</span>}</div></div>;
      })}</div></div>;
}
/** True when this club hero is where the invite cup (current, invited or past) lives. */
export function hostsInviteCup(st, clubId) {
  if (currentInviteClub(st) === clubId) return true;
  if (activeCup(st)) return false;
  return cupOf(st).seasons.some(c => inviteCupClub(st, c.series, c.car.carId) === clubId);
}
export function MakerDetail({
  id
}) {
  const {
    st
  } = useCareer();
  const {
    go
  } = useCtx();
  const club = id === "vwclub" ? {
    id: "vwclub",
    brand: "Volkswagen",
    name: "VW Club",
    short: "VW Club",
    colour: "#35f29a",
    cars: allCareerCars(st.modList).filter(c => c.series === "vwclub").map(c => c.id)
  } : MAKER_CLUBS.find(c => c.id === id);
  const p = clubProgress(st, club.id, club.cars);
  const catalog = allCareerCars(st.modList);
  const won = st.trophies.some(t => (t.award ?? "").includes(club.id) || (t.title + t.detail).toLowerCase().includes(club.brand.toLowerCase()));
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 12
  }} data-testid={"maker-detail-" + club.id}> /* @__PURE__ */<BrandHero id={club.id} brand={club.brand} title={club.name} line="Same model for every driver" colour={club.colour} locked={!p.open} testid="maker-hero" tall onClick={() => {}} /> /* @__PURE__ */<div className="row" style={{
      gap: 8
    }}> /* @__PURE__ */<span className="chip">{won ? "Trophy won" : "Not won yet"}</span> /* @__PURE__ */<span className="chip">{p.open ? "Invitation earned" : p.text}</span></div> /* @__PURE__ */<NeedGrid title="Cars" items={club.cars.map(carId => {
      const c = catalog.find(x => x.id === carId);
      return {
        kind: "car",
        name: c?.name ?? carId,
        discipline: club.brand,
        url: c?.modUrl ?? "",
        stock: !c?.modUrl,
        carId
      };
    })} catalog={catalog} installed={() => false} /> /* @__PURE__ */<button className="btn primary" disabled={!p.open} onClick={() => go("season")}>{p.open ? "Open season planner" : "Invitation locked"}</button>{hostsInviteCup(st, club.id) && /* @__PURE__ */<div data-testid={"maker-invite-cup-" + club.id}> /* @__PURE__ */<CupPage embedded /></div>}</div>;
}
export function EnduranceMenu({
  onOpen
}) {
  const {
    st
  } = useCareer();
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 14
  }} data-testid="endurance-menu">{ENDURANCE_CUPS.map(cup => /* @__PURE__ */<SeriesHero heroKey={cup.id} testid={"hero-endurance-" + cup.id} kicker={`${cup.hours} hours · ${cup.rounds} races`} title={cup.name} line={`${cup.raceHours} hour races · entry ${fmtCr(cup.entryFee)} · win ${fmtCr(cup.winPrize)}`} colour={cup.colour} trackName={cup.trackName} onClick={() => onOpen(cup.id)} />)}{!ownedEnduranceCars(st).length && /* @__PURE__ */<div className="chip amber">Own a BTCC or GT car to enter.</div>}</div>;
}
export function EnduranceCupMenu({
  id
}) {
  const {
    st,
    act
  } = useCareer();
  const cup = enduranceCupById(id);
  const gate = enduranceEligible(st, cup.id);
  const cars = ownedEnduranceCars(st);
  const running = activeEndurance(st);
  const season = running?.cup === cup.id ? running : st.endurance?.seasons.filter(s => s.cup === cup.id).at(-1);
  const pits = endurancePitWindows(cup.raceMinutes, cup.pitIntervalMin);
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 14
  }} data-testid={"endurance-cup-" + cup.id}> /* @__PURE__ */<SeriesHero heroKey={cup.id} testid="endurance-cup-hero" kicker={`${cup.hours} hour series`} title={cup.name} line={gate.reason} colour={cup.colour} trackName={cup.trackName} onClick={() => {}} /> /* @__PURE__ */<div className="row" style={{
      gap: 8,
      flexWrap: "wrap"
    }}>{cars.map(c => /* @__PURE__ */<span className="chip green">{c.name}</span>)} /* @__PURE__ */<span className="chip">Entry {fmtCr(cup.entryFee)}</span> /* @__PURE__ */<span className="chip">Race win {fmtCr(cup.winPrize)}</span> /* @__PURE__ */<span className="chip">Season prize {fmtCr(cup.seasonPrize)}</span></div> /* @__PURE__ */<div className="dim" style={{
      fontSize: 13
    }}>Each race lasts {cup.raceHours} hours. Ten races make the full {cup.hours} hours. A pit break is required every hour of racing ({pits.length} stops). The AI takes the same pit windows, so the race stays fair.</div> /* @__PURE__ */<div data-testid="endurance-trophy" className="row" style={{
      gap: 10,
      alignItems: "center"
    }}> /* @__PURE__ */<TrophyStill still={ENDURANCE_TROPHY.still} alt={ENDURANCE_TROPHY.name} size={72} /> /* @__PURE__ */<div> /* @__PURE__ */<div className="eyebrow">Championship trophy</div> /* @__PURE__ */<div style={{
          fontWeight: 800
        }}>{ENDURANCE_TROPHY.name}</div> /* @__PURE__ */<div className="dim" style={{
          fontSize: 12
        }}>Win the {cup.hours} hour cup to earn this trophy.</div></div></div>{!gate.ok && gate.reason.startsWith("Clashes with") && /* @__PURE__ */<div className="chip amber" data-testid="tournament-clash-reason" style={{
      whiteSpace: "normal",
      justifySelf: "start"
    }}>{gate.reason}</div>} /* @__PURE__ */<button className="btn primary" data-testid="endurance-enter" disabled={!gate.ok} onClick={() => act(s => startEndurance(s, cup.id), {
      ok: cup.name + " entered."
    })}>{gate.ok ? "Enter " + cup.name : "Entry locked"}</button>{season && /* @__PURE__ */<EnduranceRounds seasonId={season.id} />}</div>;
}
export function EnduranceRounds({
  seasonId
}) {
  const {
    st,
    act
  } = useCareer();
  const season = st.endurance?.seasons.find(s => s.id === seasonId);
  if (!season) return null;
  const cup = enduranceCupById(season.cup);
  const next = season.rounds.find(r => r.status !== "done");
  return /* @__PURE__ */<div data-testid="endurance-rounds" style={{
    display: "grid",
    gap: 8
  }}> /* @__PURE__ */<div className="chip green">{season.rounds.filter(r => r.status === "done").length} / {season.rounds.length} races · {cup.raceHours} hours each · pit every hour</div>{season.rounds.map(r => /* @__PURE__ */<div className="row spread" style={{
      gap: 8,
      padding: "8px 10px",
      borderRadius: 10,
      border: "1px solid var(--line)"
    }}> /* @__PURE__ */<span>Race {r.index} · {cup.raceMinutes} min{r.position ? ` · P${r.position}` : ""}</span>{next?.id === r.id && !season.done && /* @__PURE__ */<span className="row" style={{
        gap: 6
      }}>{[1, 2, 3, 4].map(p => /* @__PURE__ */<button className="btn sm" data-testid={`endurance-finish-${p}`} onClick={() => act(s => settleEnduranceRound(s, r.id, p), {
          ok: `Race ${r.index} recorded as P${p}.`
        })}>P{p}</button>)}</span>}</div>)}</div>;
}
export function SpecialTournamentMenu({
  series
}) {
  const {
    st,
    act
  } = useCareer();
  const isTransit = series.id === "transit";
  const gate = isTransit ? transitEligible(st) : offroad4x4Eligible(st);
  const owned = isTransit ? ownedTransitCars(st) : ownedOffroad4x4Cars(st);
  const running = isTransit ? activeTransit(st) : activeOffroad4x4(st);
  const lib = useApp(s => s.carLibrary);
  const tracks = useApp(s => s.library.entries);
  const catalog = useMemo(() => allCareerCars(st.modList), [st.modList]);
  const slot = series.trophySlot;
  return /* @__PURE__ */<div style={{
    display: "grid",
    gap: 14
  }} data-testid={series.id + "-menu"}> /* @__PURE__ */<SeriesHero heroKey={series.id === "transit" ? "hero-transit" : "hero-offroad4x4"} testid={series.id + "-hero"} kicker={series.kicker} title={series.name} classBadge={series.classBadge} line={gate.reason} colour={series.colour} trackName={series.heroTrackName} onClick={() => {}} /> /* @__PURE__ */<div className="dim" style={{
      fontSize: 13
    }}>{series.blurb} Entry {fmtCr(series.entryFee)} · win {fmtCr(series.winPrize)} · champion {fmtCr(series.seasonPrize)}.</div> /* @__PURE__ */<div className="row" style={{
      gap: 8,
      flexWrap: "wrap"
    }}>{owned.map(c => /* @__PURE__ */<span className="chip green">{c.name}</span>)}{!owned.length && /* @__PURE__ */<span className="chip amber">{isTransit ? "No Ford Transit van in the garage" : "No 4x4 pickup or SUV in the garage"}</span>}</div> /* @__PURE__ */<NeedGrid title="Cars" items={series.cars} catalog={catalog} installed={n => {
      const folder = catalog.find(c => c.name === n)?.acFolderGuess?.toLowerCase();
      return lib.cars.some(c => c.sim === "ac" && (c.id.toLowerCase() === folder || c.name.toLowerCase().includes(n.toLowerCase())));
    }} /> /* @__PURE__ */<NeedGrid title="Tracks" items={series.tracks} installed={n => tracks.some(t => t.sim === "ac" && t.name.toLowerCase().includes(n.toLowerCase()))} />{!gate.ok && gate.reason.startsWith("Clashes with") && /* @__PURE__ */<div className="chip amber" data-testid="tournament-clash-reason" style={{
      whiteSpace: "normal",
      justifySelf: "start"
    }}>{gate.reason}</div>} /* @__PURE__ */<button className="btn primary" data-testid={series.id + "-enter"} disabled={!gate.ok} onClick={() => act(s => isTransit ? startTransit(s) : startOffroad4x4(s), {
      ok: series.name + " entered."
    })}>{gate.ok ? "Enter " + series.name : "Entry locked"}</button>{running && /* @__PURE__ */<SpecialSeriesRounds seriesId={series.id} season={running} rounds={running.rounds} done={running.done} />} /* @__PURE__ */<div data-testid={series.id + "-trophy-slot"} className="row" style={{
      gap: 10,
      alignItems: "center",
      padding: "10px 12px",
      borderRadius: 12,
      border: "1px dashed var(--line)"
    }}> /* @__PURE__ */<Trophy size={26} style={{
        color: series.colour,
        flex: "none"
      }} /> /* @__PURE__ */<div> /* @__PURE__ */<div className="eyebrow">Championship trophy</div> /* @__PURE__ */<div style={{
          fontWeight: 800
        }}>{slot.name}</div> /* @__PURE__ */<div className="dim" style={{
          fontSize: 12
        }}>Trophy model slot ready ({slot.expectedFiles.championGlb}) — drop your custom model in when supplied.</div></div></div></div>;
}
export function SpecialSeriesRounds({
  seriesId,
  season,
  rounds,
  done
}) {
  const {
    st,
    act,
    setToast
  } = useCareer();
  const tracks = useApp(s => s.library.entries);
  const driverName = useApp(s => s.profile.name || "Driver");
  const [launching, setLaunching] = useState(null);
  const next = rounds.find(r => r.status !== "done");
  const settle = (roundId, p) => act(s => seriesId === "transit" ? settleTransitRound(s, roundId, p) : settleOffroad4x4Round(s, roundId, p), {
    ok: "Round recorded as P" + p + "."
  });
  const launch = async r => {
    setLaunching(r.id);
    try {
      const env = await acEnv(true);
      if (env.method === "unavailable") {
        setToast(env.notes.join(" ") || "Assetto Corsa is not available.", "err");
        return;
      }
      const installed = installedAcCars();
      const matchedTrack = r.track.folder ? {
        folder: r.track.folder,
        layout: r.track.layout ?? null
      } : (() => {
        const norm = x => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const want = norm(r.track.name);
        const hit = tracks.find(t => t.sim === "ac" && t.folder && (norm(t.name).includes(want) || want.includes(norm(t.name))));
        return hit?.folder ? {
          folder: hit.folder,
          layout: hit.layout ?? null
        } : void 0;
      })();
      const built = specForSpecialRound(st, seriesId, season, r, {
        driverName,
        installed,
        weathers: env.weathers,
        track: matchedTrack
      });
      const res = await api.ac.launch(built.spec);
      if (!res.ok) {
        setToast("Could not launch AC: " + res.error, "err");
        return;
      }
      setToast("Launching " + built.spec.tag.label + " in Assetto Corsa (" + built.grid.entries.length + " AI cars).", "ok");
    } catch (e) {
      setToast(e instanceof Error ? e.message : String(e), "err");
    } finally {
      setLaunching(null);
    }
  };
  return /* @__PURE__ */<div data-testid={seriesId + "-rounds"} style={{
    display: "grid",
    gap: 8
  }}> /* @__PURE__ */<div className="chip green">This series is underway · {rounds.filter(r => r.status === "done").length} / {rounds.length} rounds</div>{rounds.map(r => /* @__PURE__ */<div className="row spread" style={{
      gap: 8,
      padding: "8px 10px",
      borderRadius: 10,
      border: "1px solid var(--line)"
    }}> /* @__PURE__ */<span>Round {r.index} · {r.track.name} · {r.laps} laps{r.position ? " · P" + r.position : ""}</span>{next?.id === r.id && !done && /* @__PURE__ */<span className="row" style={{
        gap: 6
      }}> /* @__PURE__ */<button className="btn sm primary" data-testid={seriesId + "-launch"} disabled={launching === r.id} onClick={() => launch(r)}> /* @__PURE__ */<Rocket size={12} /> {launching === r.id ? "Launching…" : "Launch in AC"}</button>{[1, 2, 3, 4].map(p => /* @__PURE__ */<button className="btn sm" data-testid={seriesId + "-finish-" + p} onClick={() => settle(r.id, p)}>P{p}</button>)}</span>}</div>)}</div>;
}
