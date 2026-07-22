export default function TranscriptPanel({ chunks }) {
  const sorted = [...chunks].sort((a, b) => a.index - b.index)

  return (
    <div className="panel">
      <h2>Transcrição ao vivo</h2>
      <div className="transcript">
        {sorted.length === 0 && (
          <p className="empty">A transcrição aparecerá aqui assim que a reunião começar.</p>
        )}
        {sorted.map((c) => (
          <p key={c.index} className={`segment segment-${c.status}`}>
            {c.status === 'pending'
              ? '…'
              : c.status === 'error'
                ? '[falha ao transcrever este trecho]'
                : c.text}
          </p>
        ))}
      </div>
    </div>
  )
}
