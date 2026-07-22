export default function SummaryPanel({ summary }) {
  return (
    <div className="panel">
      <h2>Resumo da reunião</h2>
      {!summary && (
        <p className="empty">Clique em &quot;Gerar resumo com IA&quot; depois de parar a reunião.</p>
      )}
      {summary && (
        <div className="summary">
          {summary.split('\n').map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
    </div>
  )
}
