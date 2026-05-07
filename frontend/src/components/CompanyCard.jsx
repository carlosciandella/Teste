import RiskBadge from './RiskBadge.jsx'

function statusClass(situacao = '') {
  const s = situacao.toLowerCase()
  if (s.includes('ativa') || s === '2') return 'ativa'
  if (s.includes('inapt') || s.includes('baixad') || s === '8') return 'inativa'
  return 'default'
}

export default function CompanyCard({ company, onSelect }) {
  const displayName = company.nome_fantasia || company.nome || '—'
  const subName = company.nome_fantasia ? company.nome : null
  const location = [company.municipio, company.uf].filter(Boolean).join(' / ')

  return (
    <article className="company-card" onClick={() => onSelect(company)}>
      <div className="card-header">
        <div className="card-names">
          <div className="card-razao">{displayName}</div>
          {subName && <div className="card-fantasia">{subName}</div>}
        </div>
        <RiskBadge risco={company.risco} />
      </div>

      <div className="card-info">
        <div className="card-info-row">
          <span className="card-info-icon">🪪</span>
          <span className="card-cnpj">{company.cnpj || '—'}</span>
        </div>
        {company.telefone && (
          <div className="card-info-row">
            <span className="card-info-icon">📞</span>
            <span>{company.telefone}</span>
          </div>
        )}
        {location && (
          <div className="card-info-row">
            <span className="card-info-icon">📍</span>
            <span>{location}</span>
          </div>
        )}
        {company.cnae_descricao && (
          <div className="card-info-row">
            <span className="card-info-icon">🏭</span>
            <span>{company.cnae_descricao}</span>
          </div>
        )}
      </div>

      <div className="card-footer">
        {company.situacao && (
          <span className={`status-badge ${statusClass(company.situacao)}`}>
            {company.situacao}
          </span>
        )}
        <button className="btn-details">Ver detalhes →</button>
      </div>
    </article>
  )
}
