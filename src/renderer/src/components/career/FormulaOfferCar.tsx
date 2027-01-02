// @ts-nocheck
import { CarPhoto } from './media'
export /** Preview image of a formula team car offered / loaned by a team (installed AC skin preview, or a text tile). */
function FormulaOfferCarPreview({
  title,
  name,
  model,
  skin,
  note,
  width = 260
}) {
  return <div data-testid="formula-offer-car" style={{
    display: "grid",
    gap: 6,
    justifyItems: "start"
  }}>{title && <div className="eyebrow">{title}</div>} <CarPhoto car={{
      id: model ?? name,
      name,
      series: "f1",
      tier: 4,
      era: "",
      class: "formula",
      body: "formula",
      sims: [],
      price: 0,
      drivetrain: "RWD"
    }} link={model ? {
      sim: "ac",
      carId: model,
      name
    } : void 0} skin={skin} width={width} label={false} /> <div style={{
      fontSize: 12.5
    }}> <b>{name}</b>{skin ? <span className="dim"> · {skin}</span> : null}</div>{note && <div className="dim" style={{
      fontSize: 11
    }}>{note}</div>}</div>;
}
