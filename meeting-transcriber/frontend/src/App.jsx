import { useState } from 'react'
import { useMeetingRecorder } from './hooks/useMeetingRecorder'
import TranscriptPanel from './components/TranscriptPanel'
import SummaryPanel from './components/SummaryPanel'

function formatTime(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

export default function App() {
  const [language, setLanguage] = useState('pt')
  const { isRecording, chunks, error, warning, elapsed, start, stop, fullTranscript } =
    useMeetingRecorder(language)
  const [summary, setSummary] = useState(null)
  const [summarizing, setSummarizing] = useState(false)
  const [summaryError, setSummaryError] = useState(null)

  const handleSummarize = async () => {
    if (!fullTranscript.trim()) return
    setSummarizing(true)
    setSummaryError(null)
    try {
      const res = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: fullTranscript, language }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.detail || 'Falha ao gerar resumo')
      }
      const data = await res.json()
      setSummary(data.summary)
    } catch (e) {
      setSummaryError(e.message)
    } finally {
      setSummarizing(false)
    }
  }

  const handleDownload = () => {
    const blob = new Blob([fullTranscript], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transcricao-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Transcrição de Reuniões em Tempo Real</h1>
        <p className="subtitle">
          Captura microfone + áudio da aba/tela compartilhada e transcreve em blocos de ~7s via
          Whisper.
        </p>
      </header>

      <div className="controls">
        <select value={language} onChange={(e) => setLanguage(e.target.value)} disabled={isRecording}>
          <option value="pt">Português</option>
          <option value="en">English</option>
        </select>

        {!isRecording ? (
          <button className="btn btn-primary" onClick={start}>
            Iniciar reunião
          </button>
        ) : (
          <button className="btn btn-danger" onClick={stop}>
            Parar
          </button>
        )}

        <button className="btn" onClick={handleDownload} disabled={!fullTranscript.trim()}>
          Baixar transcrição (.txt)
        </button>

        <button
          className="btn"
          onClick={handleSummarize}
          disabled={!fullTranscript.trim() || summarizing}
        >
          {summarizing ? 'Gerando resumo…' : 'Gerar resumo com IA'}
        </button>

        {isRecording && <span className="timer">{formatTime(elapsed)}</span>}
      </div>

      {error && <div className="banner banner-error">{error}</div>}
      {warning && <div className="banner banner-warning">{warning}</div>}
      {summaryError && <div className="banner banner-error">{summaryError}</div>}

      <div className="panels">
        <TranscriptPanel chunks={chunks} />
        <SummaryPanel summary={summary} />
      </div>
    </div>
  )
}
