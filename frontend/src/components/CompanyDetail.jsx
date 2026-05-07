import RiskBadge from './RiskBadge.jsx'

function formatCurrency(value) {
  if (!value && value !== 0) return '—'
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function formatCep(cep) {
  if (!cep) return '—'
  const c = cep.replace(/\D/g, '')
  return c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : cep
}

function statusClass(situacao = '') {
  const s = situacao.toLowerCase()
  if (s.includes('ativa')) return 'ativa'
  if (s.includes('inapt') || s.includes('baixad')) return 'inativa'
  return 'default'
}

export default function CompanyDetail({ company, onClose }) {
  const { risco } = company
  const address = [
    company.logradouro,
    company.numero,
    company.complemento,
    company.bairro,
    company.municipio,
    company.uf,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div className="modal-names">
            <h2>{company.nome_fantasia || company.nome}</h2>
            {company.nome_fantasia && company.nome && (
              <p className="modal-fantasia">{company.nome}</p>
            )}
          </div>
          <button className="btn-close" onClick={onClose} aria-label="Fechar">✕</button>
        </div>

        <div className="modal-body">
          {/* Basic Info */}
          <section>
            <p className="modal-section-title">Dados cadastrais</p>
            <div className="modal-grid">
              <div className="modal-field">
                <label>CNPJ</label>
                <p className="mono">{company.cnpj || '—'}</p>
              </div>
              <div className="modal-field">
                <label>Situação</label>
                <p>
                  {company.situacao
                    ? <span className={`status-badge ${statusClass(company.situacao)}`}>{company.situacao}</span>
                    : '—'}
                </p>
              </div>
              <div className="modal-field">
                <label>Telefone</label>
                <p>{company.telefone || '—'}</p>
              </div>
              <div className="modal-field">
                <label>E-mail</label>
                <p style={{ wordBreak: 'break-all', fontSize: '0.85rem' }}>{company.email || '—'}</p>
              </div>
              {company.data_abertura && (
                <div className="modal-field">
                  <label>Abertura</label>
                  <p>{company.data_abertura}</p>
                </div>
              )}
              {company.porte && (
                <div className="modal-field">
                  <label>Porte</label>
                  <p>{company.porte}</p>
                </div>
              )}
              {company.capital_social !== undefined && (
                <div className="modal-field">
                  <label>Capital social</label>
                  <p>{formatCurrency(company.capital_social)}</p>
                </div>
              )}
              {company.natureza_juridica && (
                <div className="modal-field full">
                  <label>Natureza jurídica</label>
                  <p>{company.natureza_juridica}</p>
                </div>
              )}
            </div>
          </section>

          {/* Address */}
          {(address || company.cep) && (
            <section>
              <p className="modal-section-title">Endereço</p>
              <div className="modal-grid">
                {address && (
                  <div className="modal-field full">
                    <label>Logradouro</label>
                    <p>{address}</p>
                  </div>
                )}
                {company.cep && (
                  <div className="modal-field">
                    <label>CEP</label>
                    <p className="mono">{formatCep(company.cep)}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* CNAE */}
          {(company.cnae || company.cnae_descricao) && (
            <section>
              <p className="modal-section-title">Atividade econômica (CNAE)</p>
              <div className="modal-grid">
                {company.cnae && (
                  <div className="modal-field">
                    <label>Código CNAE</label>
                    <p className="mono">{company.cnae}</p>
                  </div>
                )}
                {company.cnae_descricao && (
                  <div className="modal-field full">
                    <label>Descrição</label>
                    <p>{company.cnae_descricao}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Risk Analysis */}
          {risco && (
            <section>
              <p className="modal-section-title">Análise de risco do setor</p>
              <div className="risk-block">
                <div className="risk-block-header">
                  <RiskBadge risco={risco} />
                  <div className="risk-score-bar-wrap">
                    <p className="score-label">Score de risco: {risco.score}/10</p>
                    <div className="risk-score-bar">
                      <div
                        className={`risk-score-fill ${risco.cor}`}
                        style={{ width: `${risco.score * 10}%` }}
                      />
                    </div>
                  </div>
                </div>

                <p className="risk-description">{risco.descricao}</p>

                {risco.fatores?.length > 0 && (
                  <div className="risk-factors">
                    {risco.fatores.map(fator => (
                      <span key={fator} className={`risk-factor-tag ${risco.cor}`}>
                        {fator}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* QSA */}
          {company.qsa?.length > 0 && (
            <section>
              <p className="modal-section-title">Quadro societário (QSA)</p>
              <div className="qsa-list">
                {company.qsa.map((socio, i) => (
                  <div key={i} className="qsa-item">
                    <div>
                      <p className="qsa-name">{socio.nome_socio || socio.nome || '—'}</p>
                      {socio.cpf_cnpj_socio && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {socio.cpf_cnpj_socio}
                        </p>
                      )}
                    </div>
                    <p className="qsa-qual">{socio.qualificacao_socio || socio.qualificacao || '—'}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
