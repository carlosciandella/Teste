import CompanyCard from './CompanyCard.jsx'

export default function CompanyList({ results, loading, hasSearched, onSelect }) {
  if (loading) {
    return (
      <div className="state-box">
        <div className="spinner" />
        <p className="state-title">Consultando a Receita Federal…</p>
        <p className="state-sub">Buscando dados via BrasilAPI e ReceitaWS</p>
      </div>
    )
  }

  if (!hasSearched) {
    return (
      <div className="state-box">
        <div className="state-icon">🔍</div>
        <p className="state-title">Consulte qualquer empresa brasileira</p>
        <p className="state-sub">
          Digite um CNPJ para obter dados completos da Receita Federal com análise de risco do setor.
          Cole vários CNPJs de uma vez para consulta em lote.
        </p>
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="state-box">
        <div className="state-icon">😔</div>
        <p className="state-title">Nenhuma empresa encontrada</p>
        <p className="state-sub">
          Verifique se o CNPJ está correto e tente novamente.
        </p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div className="results-header">
        <p className="results-count">
          {results.length} empresa{results.length !== 1 ? 's' : ''} encontrada{results.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="results-grid">
        {results.map(company => (
          <CompanyCard
            key={company.cnpj_raw || company.cnpj}
            company={company}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  )
}
