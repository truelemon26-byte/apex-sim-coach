import { ShieldCheck, FileText } from 'lucide-react'
import type { OfficialContractDoc, OfficialLicenceDoc, OfficialManufacturerAwardDoc } from '@shared/career/letterheads'
import { brandLogo } from '../../lib/brandLogos'

const LOGO_URLS = import.meta.glob('../../assets/logos/*.{png,svg,webp}', { eager: true, import: 'default' }) as Record<string, string>

function findLogoUrl(key: string): string | null {
  for (const [path, url] of Object.entries(LOGO_URLS)) {
    const file = path.split('/').pop() ?? ''
    const stem = file.replace(/.[^.]+$/, '').toLowerCase()
    if (stem === key.toLowerCase()) return url
  }
  return null
}

export function OfficialLicenceDocument({ doc }: { doc: OfficialLicenceDoc }) {
  const logo = findLogoUrl(doc.logoKey) ?? findLogoUrl('fia')
  return (
    <div
      data-testid="official-licence-doc"
      style={{
        border: '1px solid rgba(255,255,255,0.16)',
        borderRadius: 12,
        background: 'linear-gradient(135deg, rgba(16,22,36,0.96), rgba(9,13,22,0.98))',
        padding: '18px 22px',
        marginBottom: 16,
        boxShadow: '0 8px 28px rgba(0,0,0,0.35)'
      }}
    >
      <div className="row spread" style={{ alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.12)', paddingBottom: 12, marginBottom: 14 }}>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {logo ? <img src={logo} alt={doc.governingBody} style={{ height: 34, width: 'auto', objectFit: 'contain' }} /> : <ShieldCheck size={28} />}
          <div>
            <div style={{ fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.72 }}>{doc.governingBody}</div>
            <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.03em' }}>{doc.documentTitle}</div>
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 11.5 }}>
          <div className="mono" style={{ fontWeight: 700 }}>{doc.documentRef}</div>
          <div className="dim">Valid {doc.validFrom} – {doc.validTo}</div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, fontSize: 12.5 }}>
        <div><div className="dim" style={{ fontSize: 10.5 }}>LICENCE HOLDER</div><b>{doc.driverName}</b> <span className="dim">(Age {doc.age}, b. {doc.birthYear})</span></div>
        <div><div className="dim" style={{ fontSize: 10.5 }}>{doc.karting && doc.logoKey === 'motorsport-uk' ? <>GRADE</> : <>GRADE &amp; FIA EQUIVALENT</>}</div><b>{doc.highestLicenceName}</b> <span className="dim">· {doc.fiaGrade}</span></div>
        <div><div className="dim" style={{ fontSize: 10.5 }}>{doc.karting && doc.logoKey === 'motorsport-uk' ? 'DRIVER CATEGORISATION' : 'FIA CATEGORISATION'}</div><b>{doc.fiaCategory}</b></div>
        <div><div className="dim" style={{ fontSize: 10.5 }}>ARDS / MEDICAL</div><b>{doc.ardsStatus}</b> · <span className="dim">{doc.medicalStatus}</span></div>
        <div><div className="dim" style={{ fontSize: 10.5 }}>PENALTY POINTS (12 MO)</div><b style={{ color: doc.penaltyPoints >= 8 ? '#ff4d6d' : undefined }}>{doc.penaltyPoints} / {doc.penaltyLimit}</b>{doc.raceBanActive ? ' · RACE BAN ACTIVE' : ''}</div>
        <div><div className="dim" style={{ fontSize: 10.5 }}>SUPER LICENCE POINTS</div><b>{doc.superLicencePoints} / {doc.superLicenceRequired}</b></div>
      </div>

      <div className="row spread" style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: 10.5, opacity: 0.7 }}>
        <span>{doc.footerNote}</span>
        <span>Authorised: {doc.signatory}</span>
      </div>
    </div>
  )
}

export function OfficialContractDocument({ doc }: { doc: OfficialContractDoc }) {
  const logo = findLogoUrl(doc.logoKey) ?? findLogoUrl('fia')
  return (
    <div
      data-testid="official-contract-doc"
      style={{
        border: '1px solid rgba(255,255,255,0.16)',
        borderRadius: 12,
        background: 'linear-gradient(180deg, rgba(19,24,35,0.97), rgba(11,14,22,0.99))',
        padding: '20px 24px',
        marginBottom: 14
      }}
    >
      <div className="row spread" style={{ alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.14)', paddingBottom: 12, marginBottom: 14 }}>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {logo ? <img src={logo} alt={doc.governingBody ?? doc.teamName} style={{ height: 32, maxWidth: 96, objectFit: 'contain' }} /> : <FileText size={24} />}
          <div>
            {doc.governingBody && <div style={{ fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.72 }}>{doc.governingBody}</div>}
            <div style={{ fontSize: 15, fontWeight: 800 }}>{doc.teamName}</div>
            <div style={{ fontSize: 10.5, letterSpacing: '0.1em', opacity: 0.7 }}>{doc.classification}</div>
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 11.5 }}>
          <div className="mono" style={{ fontWeight: 700 }}>{doc.documentRef}</div>
          <div className="dim">Issued {doc.issueDate}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 8, fontSize: 12.5 }}>
        {doc.clauses.map((c) => (
          <div key={c.heading}>
            <div style={{ fontWeight: 700, fontSize: 12 }}>{c.heading}</div>
            <div className="dim" style={{ marginTop: 2 }}>{c.body}</div>
          </div>
        ))}
      </div>

      <div className="row spread" style={{ marginTop: 16, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: 11.5 }}>
        <div><div className="dim" style={{ fontSize: 10 }}>FOR THE TEAM</div><b>{doc.principalSignatory}</b></div>
        <div style={{ textAlign: 'right' }}><div className="dim" style={{ fontSize: 10 }}>DRIVER</div><b>{doc.driverSignatory}</b></div>
      </div>
      <div style={{ marginTop: 10, fontSize: 10, opacity: 0.55, textAlign: 'center' }}>{doc.statutoryFooter}</div>
    </div>
  )
}


export function OfficialManufacturerAwardDocument({ doc }: { doc: OfficialManufacturerAwardDoc }) {
  const logo = brandLogo(doc.logoKey) ?? findLogoUrl(doc.logoKey) ?? findLogoUrl('fia')
  return (
    <div
      data-testid="official-manufacturer-award-doc"
      data-brand-logo={doc.logoKey}
      style={{
        border: `1px solid ${doc.accentColour}66`,
        borderTop: `4px solid ${doc.accentColour}`,
        borderRadius: 12,
        background: 'linear-gradient(180deg, rgba(19,24,35,0.97), rgba(11,14,22,0.99))',
        padding: '20px 24px',
        marginBottom: 14
      }}
    >
      <div className="row spread" style={{ alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.14)', paddingBottom: 12, marginBottom: 14 }}>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {logo ? <img src={logo} alt={doc.brandName} data-testid="manufacturer-award-logo" style={{ height: 34, maxWidth: 96, objectFit: 'contain' }} /> : <FileText size={24} />}
          <div>
            <div style={{ fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: doc.accentColour, fontWeight: 700 }}>{doc.documentTitle}</div>
            <div style={{ fontSize: 15, fontWeight: 800 }} data-testid="manufacturer-award-header">{doc.manufacturerName}</div>
            <div style={{ fontSize: 11, opacity: 0.75 }}>{doc.seriesLabel}</div>
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 11.5 }}>
          <div className="mono" style={{ fontWeight: 700 }}>{doc.documentRef}</div>
          <div className="dim">Issued {doc.issueDate}</div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14, padding: '10px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.04)', fontSize: 12 }}>
        <div><span className="dim">Awarded Vehicle: </span><b>{doc.carName} (Free)</b></div>
        <div><span className="dim">Garage Upgrade Grant: </span><b className="mono">{doc.garageUpgradeGrant.toLocaleString('en-GB')} cr</b></div>
        <div><span className="dim">Recipient: </span><b>{doc.driverName}</b></div>
        <div><span className="dim">Delivery: </span><b>{doc.deliveryDestination === 'garage' ? 'Direct to Garage' : 'Sponsor Storage (until space is free)'}</b></div>
      </div>

      <div style={{ display: 'grid', gap: 8, fontSize: 12.5 }}>
        {doc.clauses.map((c) => (
          <div key={c.heading}>
            <div style={{ fontWeight: 700, fontSize: 12 }}>{c.heading}</div>
            <div className="dim" style={{ marginTop: 2 }}>{c.body}</div>
          </div>
        ))}
      </div>

      <div className="row spread" style={{ marginTop: 16, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: 11.5 }}>
        <div><div className="dim" style={{ fontSize: 10 }}>FOR THE MANUFACTURER</div><b>{doc.signatory}</b></div>
        <div style={{ textAlign: 'right' }}><div className="dim" style={{ fontSize: 10 }}>DRIVER</div><b>{doc.driverName}</b></div>
      </div>
      <div style={{ marginTop: 10, fontSize: 10, opacity: 0.55, textAlign: 'center' }}>{doc.statutoryFooter}</div>
    </div>
  )
}
