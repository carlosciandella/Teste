const ICONS = {
  green: '🟢',
  yellow: '🟡',
  orange: '🟠',
  red: '🔴',
}

export default function RiskBadge({ risco, size = 'sm' }) {
  if (!risco) return null
  return (
    <span className={`risk-badge ${risco.cor}`}>
      {ICONS[risco.cor]} {risco.nivel}
    </span>
  )
}
