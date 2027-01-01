// Official FIA / Motorsport UK Competition Licence & Team Contract Letterhead builders.
// Researched basis (tools/realism-sources.json):
//   - Motorsport UK competition licence: ASN crest, grade, Jan-Dec calendar validity, ARDS & medical endorsements.
//   - UK Companies Act business stationery (gov.uk): legal entity name, document ref, formal clauses, statutory footer.
//   - Company registration details use clearly generic placeholders (never invented registration numbers).
import type { CareerState } from './engine'
import { kartGoverningBody, kartGoverningBodyForSeason, type KartGoverningBody } from './kartGoverningBody'
import { LICENCES, SERIES, fmtCr, type SeriesId } from './catalog'
import { currentCareerYear, driverAge, fiaDriverCategory, superLicenceReadiness } from './driverRealism'
import { activePenaltyPointTotal } from './racingRealism'

export interface OfficialLicenceDoc {
  kind: 'licence'
  governingBody: string
  logoKey: KartGoverningBody['logoKey'] | 'fia'
  karting?: boolean
  documentTitle: string
  documentRef: string
  driverName: string
  age: number
  birthYear: number
  fiaCategory: string
  highestLicenceName: string
  fiaGrade: string
  validFrom: string
  validTo: string
  ardsStatus: 'PASSED' | 'PENDING'
  medicalStatus: string
  penaltyPoints: number
  penaltyLimit: number
  raceBanActive: boolean
  superLicencePoints: number
  superLicenceRequired: number
  signatory: string
  footerNote: string
}

export interface OfficialContractDoc {
  kind: 'contract'
  teamName: string
  governingBody?: string
  logoKey: string
  documentRef: string
  issueDate: string
  classification: string
  driverName: string
  seriesLabel: string
  seatType: 'Merit Race Seat' | 'Funded / Pay-Driver Seat' | 'Reserve & Simulator Driver' | 'Test & Development Driver'
  termText: string
  clauses: { heading: string; body: string }[]
  principalSignatory: string
  driverSignatory: string
  statutoryFooter: string
}

const TEAM_LOGO_MAP: Record<string, string> = {
  mclaren: 'mclaren',
  mercedes: 'mercedes',
  williams: 'williams',
  alpine: 'alpine',
  haas: 'haas',
  porsche: 'porsche',
  bmw: 'bmw-m',
  hitech: 'hitech',
  trident: 'trident',
  ironlynx: 'ironlynx',
  manthey: 'manthey',
  wrt: 'wrt',
  sauber: 'sauber',
  hyundai: 'hyundai-motorsport',
  toyota: 'tgr',
  garage59: 'garage59',
  walkenhorst: 'walkenhorst',
  wsr: 'wsr',
  motorbase: 'motorbase'
}

export function resolveTeamLogoKey(teamName: string): string {
  const low = teamName.toLowerCase().replace(/[^a-z0-9]/g, '')
  for (const [k, v] of Object.entries(TEAM_LOGO_MAP)) {
    if (low.includes(k)) return v
  }
  return 'fia'
}

/** Build an official FIA / Motorsport UK Competition Licence certificate from live CareerState. */
export function buildLicenceDocument(st: CareerState, driverName = 'Driver'): OfficialLicenceDoc {
  const year = currentCareerYear(st)
  const age = driverAge(st)
  const birthYear = st.realism?.birthYear ?? (year - age)
  const cat = fiaDriverCategory(st)
  const heldCircuit = LICENCES.filter(l => l.path === 'circuit' && st.licences.includes(l.id)).sort((a, b) => b.grade - a.grade)
  const top = heldCircuit[0] ?? LICENCES[0]
  const careerSeason = st.seasons?.find((s) => s.id === st.currentSeason) ?? st.seasons?.at(-1)
  const kartGov = careerSeason?.series === 'kart' ? kartGoverningBodyForSeason(careerSeason) : null
  const isIntl = kartGov ? kartGov.logoKey === 'fia-karting' : top.id === 'international' || top.id === 'national'
  const today = st.calendar?.date ?? `${year}-03-01`
  const penaltyPoints = activePenaltyPointTotal(st.racingRealism?.penaltyPoints ?? [], today)
  const sl = superLicenceReadiness(st)
  const seqHex = String((st.seq ?? 1) + 1000).slice(-4)

  const doc: OfficialLicenceDoc = {
    kind: 'licence',
    governingBody: isIntl ? 'Fédération Internationale de l’Automobile (FIA)' : 'Motorsport UK (ASN)',
    logoKey: isIntl ? 'fia' : 'motorsport-uk',
    documentTitle: isIntl ? 'FIA INTERNATIONAL COMPETITION LICENCE' : 'MOTORSPORT UK COMPETITION LICENCE',
    documentRef: `${isIntl ? 'FIA' : 'MSUK'}-${year}-${seqHex}`,
    driverName: driverName || 'Driver',
    age,
    birthYear,
    fiaCategory: `FIA ${cat.category}`,
    highestLicenceName: top.name,
    fiaGrade: top.fiaGrade ?? 'National Grade',
    validFrom: `01 JAN ${year}`,
    validTo: `31 DEC ${year}`,
    ardsStatus: st.realism?.ards?.passed ? 'PASSED' : 'PENDING',
    medicalStatus: st.realism?.medical?.cleared ? `FIT TO COMPETE (${st.realism.medical.validYear})` : 'PENDING MEDICAL',
    penaltyPoints,
    penaltyLimit: 12,
    raceBanActive: !!st.racingRealism?.raceBan?.active,
    superLicencePoints: sl.points.total,
    superLicenceRequired: sl.points.required,
    signatory: isIntl ? 'FIA Sporting Department — Licencing Authority' : 'Motorsport UK — Competitor Licencing',
    footerNote: 'Issued under the FIA International Sporting Code & National Competition Rules. Annual validity: 1 January to 31 December.'
  }
  if (!kartGov) return doc
  const intl = kartGov.logoKey === 'fia-karting'
  return {
    ...doc,
    karting: true,
    governingBody: intl ? 'FIA Karting' : 'Motorsport UK (ASN)',
    logoKey: kartGov.logoKey,
    documentTitle: intl ? 'FIA KARTING COMPETITION LICENCE' : 'MOTORSPORT UK KARTING COMPETITION LICENCE',
    documentRef: (intl ? 'FIAK-' : 'MSUK-') + doc.documentRef.split('-').slice(1).join('-'),
    fiaCategory: intl ? 'FIA Karting · ' + cat.category : cat.category,
    fiaGrade: intl ? doc.fiaGrade.replace(/^FIA\b/, 'FIA Karting') : doc.fiaGrade.replace(/^FIA\s+/, ''),
    signatory: intl ? 'FIA Karting Sporting Department — Licencing Authority' : 'Motorsport UK — Competitor Licencing',
    footerNote: intl
      ? 'Issued under the FIA Karting competition rules. Annual validity: 1 January to 31 December.'
      : 'Issued under the Motorsport UK competition rules. Annual validity: 1 January to 31 December.'
  }
}

/** Build a formal Team Contract or Offer Letterhead document (UK Companies Act / FIA stationery conventions). */
export function buildContractDocument(params: {
  teamName: string
  driverName: string
  series: SeriesId | string
  seatType: 'merit' | 'pay' | 'reserve' | 'test'
  lengthSeasons: number
  optionYear?: boolean
  salaryPerRound: number
  seasonContribution?: number
  podiumBonus?: number
  winBonus?: number
  releaseClauseFee: number
  issueDate: string
  principalName?: string
  career?: Pick<CareerState, 'seasons' | 'currentSeason'>
}): OfficialContractDoc {
  const kartGov = params.series === 'kart' ? kartGoverningBody(params.career) : null
  const seatLabels: Record<typeof params.seatType, OfficialContractDoc['seatType']> = {
    merit: 'Merit Race Seat',
    pay: 'Funded / Pay-Driver Seat',
    reserve: 'Reserve & Simulator Driver',
    test: 'Test & Development Driver'
  }
  const year = params.issueDate.slice(0, 4) || '2026'
  const refCode = params.teamName.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'TEAM'
  const termText = `${params.lengthSeasons} Season${params.lengthSeasons > 1 ? 's' : ''}${params.optionYear ? ' (+1 Team Option Year)' : ' (Fixed Term)'}`

  const financialBody = params.seatType === 'pay'
    ? `Funded Seat Agreement: Driver brings a season budget contribution of ${fmtCr(params.seasonContribution ?? 0)} (from personal credits, sponsors, or scholarship). Base round salary: ${fmtCr(0)}.`
    : `Base Retainer / Salary: ${fmtCr(params.salaryPerRound)} per championship round.${params.podiumBonus ? ` Podium bonus: ${fmtCr(params.podiumBonus)}.` : ''}${params.winBonus ? ` Race win bonus: ${fmtCr(params.winBonus)}.` : ''}`

  return {
    kind: 'contract',
    teamName: params.teamName,
    logoKey: kartGov ? kartGov.logoKey : resolveTeamLogoKey(params.teamName),
    ...(kartGov ? { governingBody: kartGov.name } : {}),
    documentRef: `CTR-${refCode}-${year}`,
    issueDate: params.issueDate,
    classification: 'CONFIDENTIAL — DRIVER SERVICES AGREEMENT',
    driverName: params.driverName || 'Driver',
    seriesLabel: SERIES.find((s) => s.id === params.series)?.name ?? String(params.series).toUpperCase(),
    seatType: seatLabels[params.seatType],
    termText,
    clauses: [
      { heading: '1. Appointment & Championship', body: `${params.teamName} appoints ${params.driverName || 'Driver'} as ${seatLabels[params.seatType]} for the ${SERIES.find((s) => s.id === params.series)?.name ?? String(params.series).toUpperCase()} championship programme.` },
      { heading: '2. Term & Option', body: `Contract duration: ${termText}. Performance review conducted at the close of each championship season.` },
      { heading: '3. Financial Terms', body: financialBody },
      { heading: '4. Release & Buyout Clause', body: `Early termination or transfer to another team requires a release buyout of ${fmtCr(params.releaseClauseFee)} payable by the Driver or acquiring team.` },
      { heading: '5. Sporting & Medical Compliance', body: kartGov
        ? 'Driver must hold a valid competition licence, current ' + kartGov.name + ' medical clearance, and remain free of ' + kartGov.name + ' 12-point race suspensions. Team orders may be issued at the Team Principal’s discretion.'
        : 'Driver must hold a valid competition licence, current FIA/ASN medical clearance, and remain free of FIA 12-point race suspensions. Team orders may be issued at the Team Principal’s discretion.' }
    ],
    principalSignatory: params.principalName ?? `Team Principal, ${params.teamName}`,
    driverSignatory: params.driverName || 'Driver',
    statutoryFooter: `${params.teamName} · Motorsport Division · Registered Entity: [Generic Registered Motorsport Entity] · Registered Office: [Team Headquarters, Applicable Jurisdiction]`
  }
}


export interface OfficialManufacturerAwardDoc {
  kind: 'manufacturer-award'
  manufacturerName: string
  brandName: string
  logoKey: string
  accentColour: string
  documentTitle: string
  documentRef: string
  issueDate: string
  driverName: string
  carName: string
  carId: string
  seriesLabel: string
  garageUpgradeGrant: number
  garageLabelFrom: string
  garageLabelTo: string
  deliveryDestination: 'garage' | 'sponsor-storage'
  clauses: { heading: string; body: string }[]
  signatory: string
  statutoryFooter: string
}

export function buildManufacturerAwardDocument(opts: {
  st: CareerState
  manufacturerName: string
  brandName: string
  logoKey: string
  accentColour: string
  signatory: string
  driverName?: string
  carId: string
  carName: string
  garageUpgradeGrant: number
  garageLabelFrom: string
  garageLabelTo: string
  deliveryDestination: 'garage' | 'sponsor-storage'
}): OfficialManufacturerAwardDoc {
  const year = currentCareerYear(opts.st)
  const today = opts.st.calendar?.date ?? `${year}-03-01`
  const prefix = opts.brandName.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 4) || 'MFG'
  const seqHex = String((opts.st.seq ?? 1) + 4000).slice(-4)
  const deliveryClause = opts.deliveryDestination === 'garage'
    ? `Vehicle delivery is scheduled directly to your active garage bay at zero acquisition cost.`
    : `Because no free garage bay is currently available, the vehicle will be placed in secure Sponsor Storage upon acceptance. Once garage space is available, move it from Sponsor Storage into your garage to enter events.`
  return {
    kind: 'manufacturer-award',
    manufacturerName: opts.manufacturerName,
    brandName: opts.brandName,
    logoKey: opts.logoKey,
    accentColour: opts.accentColour,
    documentTitle: 'OFFICIAL MANUFACTURER SPONSORSHIP & VEHICLE ALLOCATION',
    documentRef: `${prefix}-SC-${year}-${seqHex}`,
    issueDate: today,
    driverName: opts.driverName || 'Driver',
    carName: opts.carName,
    carId: opts.carId,
    seriesLabel: 'Clubman Supercar Series (National)',
    garageUpgradeGrant: opts.garageUpgradeGrant,
    garageLabelFrom: opts.garageLabelFrom,
    garageLabelTo: opts.garageLabelTo,
    deliveryDestination: opts.deliveryDestination,
    clauses: [
      {
        heading: '1. Factory Vehicle Allocation (Complimentary)',
        body: `Following your National, European and International Hot Hatch championship victories, ${opts.manufacturerName} awards ${opts.driverName || 'the Driver'} one complimentary ${opts.carName} for competition in the Clubman Supercar Series.`
      },
      {
        heading: '2. Garage Expansion Allowance',
        body: `To support the step up from clubman tin-tops, a one-off facility allowance of ${fmtCr(opts.garageUpgradeGrant)} is included — matching the exact net upgrade cost from ${opts.garageLabelFrom} to ${opts.garageLabelTo}. No additional cash retainer is attached to this allocation.`
      },
      {
        heading: '3. Delivery & Storage',
        body: deliveryClause
      },
      {
        heading: '4. Series Progression',
        body: `Entry to the Clubman Supercar Series (National) is open immediately. Clearing National, European and International stages in Supercars unlocks the next step on the career ladder.`
      }
    ],
    signatory: opts.signatory,
    statutoryFooter: `${opts.manufacturerName} · Customer Motorsport Programme · Issued via Apex Career Competition Desk`
  }
}
