import { useState } from 'react'

function parseCnpjs(text) {
  return text
    .split(/[\n,;]+/)
    .map(s => s.trim())
    .filter(Boolean)
}

export default function SearchForm({ onSearch, loading }) {
  const [input, setInput] = useState('')
  const [mode, setMode] = useState('single') // 'single' | 'batch'

  const cnpjs = parseCnpjs(input)
  const isValid = cnpjs.length > 0

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!isValid) return
    if (cnpjs.length === 1) {
      onSearch({ type: 'single', cnpj: cnpjs[0] })
    } else {
      onSearch({ type: 'batch', cnpjs })
    }
  }

  const isBatch = cnpjs.length > 1

  return (
    <form className="search-card" onSubmit={handleSubmit}>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.375rem', alignItems: 'center' }}>
            <label htmlFor="cnpj-input" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {isBatch ? `${cnpjs.length} CNPJs detectados` : 'CNPJ da empresa'}
            </label>
            {isBatch && (
              <span style={{ fontSize: '0.75rem', background: 'var(--risk-green-bg)', color: 'var(--risk-green-text)', border: '1px solid var(--risk-green-border)', padding: '0.1rem 0.5rem', borderRadius: 9999, fontWeight: 600 }}>
                Lote
              </span>
            )}
          </div>
          <textarea
            id="cnpj-input"
            rows={isBatch ? Math.min(cnpjs.length + 1, 5) : 1}
            placeholder="Ex: 33.000.167/0001-01&#10;Para vários CNPJs, separe por vírgula ou coloque um por linha"
            value={input}
            onChange={e => setInput(e.target.value)}
            style={{
              width: '100%',
              padding: '0.625rem 0.875rem',
              border: '1.5px solid var(--border)',
              borderRadius: 8,
              fontSize: '0.95rem',
              fontFamily: 'inherit',
              color: 'var(--text)',
              background: 'var(--surface)',
              outline: 'none',
              resize: 'vertical',
              lineHeight: 1.5,
              transition: 'border-color 0.15s, box-shadow 0.15s',
            }}
            onFocus={e => {
              e.target.style.borderColor = 'var(--primary-light)'
              e.target.style.boxShadow = '0 0 0 3px rgba(59,130,246,0.12)'
            }}
            onBlur={e => {
              e.target.style.borderColor = 'var(--border)'
              e.target.style.boxShadow = 'none'
            }}
          />
        </div>

        <button
          type="submit"
          className="btn-search"
          disabled={loading || !isValid}
          style={{ alignSelf: 'flex-end' }}
        >
          {loading ? (
            <>
              <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              Buscando…
            </>
          ) : (
            <>🔍 {isBatch ? `Buscar ${cnpjs.length}` : 'Buscar'}</>
          )}
        </button>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
        <p className="search-hint">
          💡 Digite um CNPJ ou cole vários (um por linha ou separados por vírgula) para consulta em lote
        </p>
        <p className="search-hint">
          🆓 100% gratuito — sem cadastro, sem token, sem limites artificiais
        </p>
      </div>
    </form>
  )
}
