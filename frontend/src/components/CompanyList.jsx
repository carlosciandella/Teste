import CompanyCard from './CompanyCard.jsx'

export default function CompanyList({ results, loading, count, hasSearched, onSelect }) {
  if (loading) {
    return (
      <div className="state-box">
        <div className="spinner" />
        <p className="state-title">Buscando empresas…</p>
        <p className="state-sub">Consultando a Receita Federal e Brasil.io</p>
      </div>
    )
  }

  if (!hasSearched) {
    return (
      <div className="state-box">
        <div className="state-icon">🔍</div>
        <p className="state-title">Pesquise por empresas brasileiras</p>
        <p className="state-sub">
          Busque pelo nome, CNPJ, telefone ou filtre por estado, município e setor CNAE.
          Cada resultado inclui análise de risco do setor.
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
          Tente usar termos mais amplos, verificar a grafia ou remover alguns filtros.
        </p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div className="results-header">
        <p className="results-count">
          {results.length} resultado{results.length !== 1 ? 's' : ''}
          {count > results.length ? ` de ${count.toLocaleString('pt-BR')} encontrados` : ''}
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
