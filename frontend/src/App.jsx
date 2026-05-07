import { useState } from 'react'
import SearchForm from './components/SearchForm.jsx'
import CompanyList from './components/CompanyList.jsx'
import CompanyDetail from './components/CompanyDetail.jsx'

function cleanCnpj(str) {
  return str.replace(/\D/g, '')
}

export default function App() {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedCompany, setSelectedCompany] = useState(null)
  const [count, setCount] = useState(0)
  const [hasSearched, setHasSearched] = useState(false)

  const handleSearch = async (params) => {
    setLoading(true)
    setError(null)
    setHasSearched(true)

    try {
      const digits = cleanCnpj(params.q || '')
      const isCnpj = digits.length === 14

      if (isCnpj) {
        const resp = await fetch(`/api/cnpj/${digits}`)
        const data = await resp.json()
        if (!resp.ok) throw new Error(data.detail || 'CNPJ não encontrado')
        setResults([data])
        setCount(1)
      } else {
        const qs = new URLSearchParams()
        if (params.q)     qs.set('q', params.q)
        if (params.phone) qs.set('phone', params.phone)
        if (params.state) qs.set('state', params.state)
        if (params.city)  qs.set('city', params.city)
        if (params.cnae)  qs.set('cnae', params.cnae)

        const resp = await fetch(`/api/search?${qs}`)
        const data = await resp.json()
        if (!resp.ok) throw new Error(data.detail || 'Erro ao buscar empresas')
        setResults(data.results ?? [])
        setCount(data.count ?? 0)
      }
    } catch (e) {
      setError(e.message)
      setResults([])
      setCount(0)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectCompany = async (company) => {
    // Already has full detail fields
    if (company.logradouro !== undefined || company.qsa !== undefined) {
      setSelectedCompany(company)
      return
    }

    // Fetch full detail by CNPJ
    try {
      const cnpj = cleanCnpj(company.cnpj || company.cnpj_raw || '')
      if (!cnpj) { setSelectedCompany(company); return }
      const resp = await fetch(`/api/cnpj/${cnpj}`)
      const data = await resp.json()
      setSelectedCompany(resp.ok ? data : company)
    } catch {
      setSelectedCompany(company)
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="header-icon">🏢</div>
          <div>
            <h1>Pesquisa de Empresas</h1>
            <p>Busque empresas brasileiras por nome, CNPJ, telefone ou setor — com análise de risco incluída</p>
          </div>
        </div>
      </header>

      <main className="app-main">
        <SearchForm onSearch={handleSearch} loading={loading} />

        {error && (
          <div className="error-banner">
            <span className="error-icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {!error && (
          <CompanyList
            results={results}
            loading={loading}
            count={count}
            hasSearched={hasSearched}
            onSelect={handleSelectCompany}
          />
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
