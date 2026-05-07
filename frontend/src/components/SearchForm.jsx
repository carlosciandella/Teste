import { useState } from 'react'

const UF_OPTIONS = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
  'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO',
]

export default function SearchForm({ onSearch, loading }) {
  const [q, setQ] = useState('')
  const [phone, setPhone] = useState('')
  const [state, setState] = useState('')
  const [city, setCity] = useState('')
  const [cnae, setCnae] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    onSearch({ q: q.trim(), phone: phone.trim(), state, city: city.trim(), cnae: cnae.trim() })
  }

  const hasFilters = phone || state || city || cnae

  return (
    <form className="search-card" onSubmit={handleSubmit}>
      <div className="search-row">
        <div className="search-input-wrap">
          <label htmlFor="q">Nome da empresa ou CNPJ</label>
          <input
            id="q"
            type="text"
            placeholder="Ex: Petrobras ou 33.000.167/0001-01"
            value={q}
            onChange={e => setQ(e.target.value)}
            autoComplete="off"
          />
        </div>

        <button
          type="button"
          className="btn-filters-toggle"
          onClick={() => setShowFilters(v => !v)}
          title="Filtros avançados"
        >
          {hasFilters ? '🔧' : '⚙️'}
          {showFilters ? 'Ocultar' : 'Filtros'}
        </button>

        <button type="submit" className="btn-search" disabled={loading || !q.trim()}>
          {loading ? (
            <>
              <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              Buscando…
            </>
          ) : (
            <>🔍 Buscar</>
          )}
        </button>
      </div>

      {showFilters && (
        <div className="filters-grid">
          <div className="search-input-wrap">
            <label htmlFor="phone">Telefone</label>
            <input
              id="phone"
              type="text"
              placeholder="(11) 99999-9999"
              value={phone}
              onChange={e => setPhone(e.target.value)}
            />
          </div>

          <div className="search-input-wrap">
            <label htmlFor="state">Estado (UF)</label>
            <select id="state" value={state} onChange={e => setState(e.target.value)}>
              <option value="">Todos</option>
              {UF_OPTIONS.map(uf => (
                <option key={uf} value={uf}>{uf}</option>
              ))}
            </select>
          </div>

          <div className="search-input-wrap">
            <label htmlFor="city">Município</label>
            <input
              id="city"
              type="text"
              placeholder="São Paulo"
              value={city}
              onChange={e => setCity(e.target.value)}
            />
          </div>

          <div className="search-input-wrap">
            <label htmlFor="cnae">Código CNAE</label>
            <input
              id="cnae"
              type="text"
              placeholder="Ex: 6201"
              value={cnae}
              onChange={e => setCnae(e.target.value)}
            />
          </div>
        </div>
      )}

      <p className="search-hint">
        💡 Digite um CNPJ para busca direta (sem necessidade de token) ou use o nome para busca por texto via Brasil.io
      </p>
    </form>
  )
}
