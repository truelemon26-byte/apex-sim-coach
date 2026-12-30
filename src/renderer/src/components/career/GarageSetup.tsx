// @ts-nocheck
import { useMemo, useState } from 'react'
import { TYRE_PRESETS, defaultCarSetup, normaliseCarSetup, setupOf } from '../../../../shared/career/carSetup'
import { useCareer } from '../../lib/career'
export var TABS$1 = [{
  id: "tyres",
  label: "Tyres"
}, {
  id: "align",
  label: "Alignment"
}, {
  id: "brakes",
  label: "Brakes"
}, {
  id: "suspension",
  label: "Suspension"
}, {
  id: "aero",
  label: "Aero"
}, {
  id: "drive",
  label: "Drivetrain"
}, {
  id: "fuel",
  label: "Fuel & electronics"
}];
export function Num({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange
}) {
  return /* @__PURE__ */<label style={{
    display: "grid",
    gap: 4,
    padding: 10,
    borderRadius: 12,
    border: "1px solid var(--line)",
    background: "rgba(255,255,255,0.02)"
  }}> /* @__PURE__ */<span className="row spread" style={{
      fontSize: 12
    }}> /* @__PURE__ */<span className="dim">{label}</span> /* @__PURE__ */<b className="mono">{value}{unit ? ` ${unit}` : ""}</b></span> /* @__PURE__ */<input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} /></label>;
}
export function GarageSetup({
  own
}) {
  const {
    act
  } = useCareer();
  const [tab, setTab] = useState("tyres");
  const setup = useMemo(() => setupOf(own), [own]);
  const save = patch => act(s => ({
    ...s,
    cars: s.cars.map(c => c.uid === own.uid ? {
      ...c,
      setup: normaliseCarSetup({
        ...setupOf(c),
        ...patch
      })
    } : c)
  }));
  const set = (key, n) => save({
    [key]: n
  });
  return /* @__PURE__ */<div data-testid="garage-setup" style={{
    display: "grid",
    gap: 14
  }}> /* @__PURE__ */<div className="row spread" style={{
      gap: 10,
      flexWrap: "wrap"
    }}> /* @__PURE__ */<div> /* @__PURE__ */<div className="eyebrow">Race setup</div> /* @__PURE__ */<div className="dim" style={{
          fontSize: 12.5,
          marginTop: 4
        }}>Saved on this car and loaded in Assetto Corsa on the next launch.</div></div> /* @__PURE__ */<button className="btn sm" data-testid="garage-setup-reset" onClick={() => act(s => ({
        ...s,
        cars: s.cars.map(c => c.uid === own.uid ? {
          ...c,
          setup: defaultCarSetup()
        } : c)
      }), {
        ok: "Setup reset to the garage baseline."
      })}>Reset baseline</button></div> /* @__PURE__ */<div className="row" style={{
      gap: 6,
      flexWrap: "wrap"
    }} data-testid="garage-setup-tabs">{TABS$1.map(t => /* @__PURE__ */<button className={tab === t.id ? "btn primary sm" : "btn sm"} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>{tab === "tyres" && /* @__PURE__ */<div style={{
      display: "grid",
      gap: 12
    }}> /* @__PURE__ */<div className="row" style={{
        gap: 8,
        flexWrap: "wrap"
      }} data-testid="garage-tyre-presets">{TYRE_PRESETS.map(p => /* @__PURE__ */<button className={setup.compound === p.id ? "btn primary sm" : "btn sm"} data-testid={`tyre-${p.id}`} onClick={() => save({
          compound: p.id,
          compoundIndex: void 0,
          compoundName: void 0
        })} title={p.name}>{p.label} /* @__PURE__ */<span className="dim" style={{
            marginLeft: 6,
            fontSize: 11
          }}>{p.name}</span></button>)}</div> /* @__PURE__ */<div className="grid" style={{
        gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
        gap: 8
      }}> /* @__PURE__ */<Num label="Front left pressure" value={setup.pressureLF} min={15} max={40} step={.1} unit="psi" onChange={n => set("pressureLF", n)} /> /* @__PURE__ */<Num label="Front right pressure" value={setup.pressureRF} min={15} max={40} step={.1} unit="psi" onChange={n => set("pressureRF", n)} /> /* @__PURE__ */<Num label="Rear left pressure" value={setup.pressureLR} min={15} max={40} step={.1} unit="psi" onChange={n => set("pressureLR", n)} /> /* @__PURE__ */<Num label="Rear right pressure" value={setup.pressureRR} min={15} max={40} step={.1} unit="psi" onChange={n => set("pressureRR", n)} /></div></div>}{tab === "align" && /* @__PURE__ */<div className="grid" style={{
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 8
    }}> /* @__PURE__ */<Num label="Front left camber" value={setup.camberLF} min={-5} max={1} step={.1} unit="°" onChange={n => set("camberLF", n)} /> /* @__PURE__ */<Num label="Front right camber" value={setup.camberRF} min={-5} max={1} step={.1} unit="°" onChange={n => set("camberRF", n)} /> /* @__PURE__ */<Num label="Rear left camber" value={setup.camberLR} min={-5} max={1} step={.1} unit="°" onChange={n => set("camberLR", n)} /> /* @__PURE__ */<Num label="Rear right camber" value={setup.camberRR} min={-5} max={1} step={.1} unit="°" onChange={n => set("camberRR", n)} /> /* @__PURE__ */<Num label="Front left toe" value={setup.toeLF} min={-1} max={1} step={.05} unit="°" onChange={n => set("toeLF", n)} /> /* @__PURE__ */<Num label="Front right toe" value={setup.toeRF} min={-1} max={1} step={.05} unit="°" onChange={n => set("toeRF", n)} /> /* @__PURE__ */<Num label="Rear left toe" value={setup.toeLR} min={-1} max={1} step={.05} unit="°" onChange={n => set("toeLR", n)} /> /* @__PURE__ */<Num label="Rear right toe" value={setup.toeRR} min={-1} max={1} step={.05} unit="°" onChange={n => set("toeRR", n)} /></div>}{tab === "brakes" && /* @__PURE__ */<div className="grid" style={{
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 8
    }}> /* @__PURE__ */<Num label="Brake bias" value={setup.brakeBias} min={50} max={80} step={.5} unit="%" onChange={n => set("brakeBias", n)} /> /* @__PURE__ */<Num label="Brake power" value={setup.brakePower} min={70} max={100} step={1} unit="%" onChange={n => set("brakePower", n)} /></div>}{tab === "suspension" && /* @__PURE__ */<div className="grid" style={{
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 8
    }}> /* @__PURE__ */<Num label="Front left ride" value={setup.rideLF} min={20} max={120} onChange={n => set("rideLF", n)} /> /* @__PURE__ */<Num label="Front right ride" value={setup.rideRF} min={20} max={120} onChange={n => set("rideRF", n)} /> /* @__PURE__ */<Num label="Rear left ride" value={setup.rideLR} min={20} max={120} onChange={n => set("rideLR", n)} /> /* @__PURE__ */<Num label="Rear right ride" value={setup.rideRR} min={20} max={120} onChange={n => set("rideRR", n)} /> /* @__PURE__ */<Num label="Front left spring" value={setup.springLF} min={20} max={200} onChange={n => set("springLF", n)} /> /* @__PURE__ */<Num label="Front right spring" value={setup.springRF} min={20} max={200} onChange={n => set("springRF", n)} /> /* @__PURE__ */<Num label="Rear left spring" value={setup.springLR} min={20} max={200} onChange={n => set("springLR", n)} /> /* @__PURE__ */<Num label="Rear right spring" value={setup.springRR} min={20} max={200} onChange={n => set("springRR", n)} /> /* @__PURE__ */<Num label="Front bump" value={setup.bumpLF} min={0} max={20} onChange={n => save({
        bumpLF: n,
        bumpRF: n
      })} /> /* @__PURE__ */<Num label="Rear bump" value={setup.bumpLR} min={0} max={20} onChange={n => save({
        bumpLR: n,
        bumpRR: n
      })} /> /* @__PURE__ */<Num label="Front rebound" value={setup.reboundLF} min={0} max={20} onChange={n => save({
        reboundLF: n,
        reboundRF: n
      })} /> /* @__PURE__ */<Num label="Rear rebound" value={setup.reboundLR} min={0} max={20} onChange={n => save({
        reboundLR: n,
        reboundRR: n
      })} /> /* @__PURE__ */<Num label="Front anti-roll" value={setup.arbFront} min={0} max={10} onChange={n => set("arbFront", n)} /> /* @__PURE__ */<Num label="Rear anti-roll" value={setup.arbRear} min={0} max={10} onChange={n => set("arbRear", n)} /></div>}{tab === "aero" && /* @__PURE__ */<div className="grid" style={{
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 8
    }}> /* @__PURE__ */<Num label="Front wing" value={setup.wingFront} min={0} max={20} onChange={n => set("wingFront", n)} /> /* @__PURE__ */<Num label="Rear wing" value={setup.wingRear} min={0} max={20} onChange={n => set("wingRear", n)} /></div>}{tab === "drive" && /* @__PURE__ */<div className="grid" style={{
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 8
    }}> /* @__PURE__ */<Num label="Diff power" value={setup.diffPower} min={0} max={100} unit="%" onChange={n => set("diffPower", n)} /> /* @__PURE__ */<Num label="Diff coast" value={setup.diffCoast} min={0} max={100} unit="%" onChange={n => set("diffCoast", n)} /> /* @__PURE__ */<Num label="Diff preload" value={setup.diffPreload} min={0} max={100} onChange={n => set("diffPreload", n)} /></div>}{tab === "fuel" && /* @__PURE__ */<div className="grid" style={{
      gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
      gap: 8
    }}> /* @__PURE__ */<Num label="Fuel load" value={setup.fuel} min={1} max={120} unit="L" onChange={n => set("fuel", n)} /> /* @__PURE__ */<Num label="Engine map" value={setup.engineMap} min={0} max={8} onChange={n => set("engineMap", n)} /> /* @__PURE__ */<Num label="Traction control" value={setup.tractionControl} min={0} max={10} onChange={n => set("tractionControl", n)} /> /* @__PURE__ */<Num label="ABS" value={setup.abs} min={0} max={10} onChange={n => set("abs", n)} /></div>}</div>;
}
