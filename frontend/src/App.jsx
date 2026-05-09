import { useState } from 'react'
import SearchForm from './components/SearchForm.jsx'
import CompanyList from './components/CompanyList.jsx'
import CompanyDetail from './components/CompanyDetail.jsx'
import HabitTracker from './components/HabitTracker.jsx'

export default function App() {
  const [tab, setTab] = useState('habits')
  const [results, setResults] = useState([])
  const [batchErrors, setBatchErrors] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedCompany, setSelectedCompany] = useState(null)
  const [hasSearched, setHasSearched] = useState(false)

  const handleSearch = async ({ type, cnpj, cnpjs }) => {
    setLoading(true)
    setError(null)
    setBatchErrors([])
    setHasSearched(true)

    try {
      if (type === 'single') {
        const digits = cnpj.replace(/\D/g, '')
        const resp = await fetch(`/api/cnpj/${digits}`)
        const data = await resp.json()
        if (!resp.ok) throw new Error(data.detail || 'CNPJ não encontrado')
        setResults([data])
      } else {
        const resp = await fetch('/api/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cnpjs }),
        })
        const data = await resp.json()
        if (!resp.ok) throw new Error(data.detail || 'Erro ao processar lote')
        setResults(data.results ?? [])
        setBatchErrors(data.errors ?? [])
      }
    } catch (e) {
      setError(e.message)
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="header-icon">{tab === 'habits' ? '📋' : '🏢'}</div>
          <div>
            <h1>{tab === 'habits' ? 'Controle de Hábitos' : 'Pesquisa de Empresas'}</h1>
            <p>{tab === 'habits'
              ? 'Acompanhe seus hábitos diários e mantenha sua sequência'
              : 'Consulte dados da Receita Federal e veja análise de risco do setor — sem cadastro, sem custo'
            }</p>
          </div>
        </div>
      </header>

      <nav className="app-nav">
        <button
          className={`app-nav-tab${tab === 'habits' ? ' active' : ''}`}
          onClick={() => setTab('habits')}
        >
          📋 Hábitos
        </button>
        <button
          className={`app-nav-tab${tab === 'companies' ? ' active' : ''}`}
          onClick={() => setTab('companies')}
        >
          🏢 Empresas
        </button>
      </nav>

      <main className="app-main">
        {tab === 'habits' && <HabitTracker />}

        {tab === 'companies' && (
          <>
            <SearchForm onSearch={handleSearch} loading={loading} />

            {error && (
              <div className="error-banner">
                <span className="error-icon">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {batchErrors.length > 0 && (
              <div className="error-banner" style={{ flexDirection: 'column', gap: '0.25rem' }}>
                <span style={{ fontWeight: 600 }}>⚠️ {batchErrors.length} CNPJ(s) com problema:</span>
                {batchErrors.map((e, i) => (
                  <span key={i} style={{ fontSize: '0.85rem' }}>
                    {e.input && <strong>{e.input}: </strong>}{e.erro}
                  </span>
                ))}
              </div>
            )}

            {!error && (
              <CompanyList
                results={results}
                loading={loading}
                hasSearched={hasSearched}
                onSelect={setSelectedCompany}
              />
            )}
          </>
        )}
      </main>

      {selectedCompany && (
        <CompanyDetail
          company={selectedCompany}
          onClose={() => setSelectedCompany(null)}
        />
      )}
    </div>
  )
}
