import { useState, useEffect } from 'react'

const STORAGE_KEY = 'habit-tracker-data'

const DEFAULT_HABITS = [
  { id: '1', name: 'Exercício', icon: '💪', color: '#3b82f6' },
  { id: '2', name: 'Leitura', icon: '📚', color: '#8b5cf6' },
  { id: '3', name: 'Água (2L)', icon: '💧', color: '#06b6d4' },
  { id: '4', name: 'Meditação', icon: '🧘', color: '#10b981' },
  { id: '5', name: 'Sono adequado', icon: '😴', color: '#f59e0b' },
]

const ICONS = ['💪', '📚', '💧', '🧘', '😴', '🏃', '🥗', '✍️', '🎯', '🌿', '🎨', '🎵', '🧠', '❤️', '⭐']
const COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#f97316', '#84cc16', '#ec4899', '#6366f1']

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-')
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

function getLast7Days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return d.toISOString().slice(0, 10)
  })
}

function computeStreak(completions, habits) {
  if (!habits.length) return 0
  let streak = 0
  const d = new Date()
  while (true) {
    const key = d.toISOString().slice(0, 10)
    const done = completions[key] || []
    const allDone = habits.every(h => done.includes(h.id))
    if (!allDone) break
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

export default function HabitTracker() {
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) return JSON.parse(saved)
    } catch {}
    return { habits: DEFAULT_HABITS, completions: {} }
  })

  const [showAdd, setShowAdd] = useState(false)
  const [newHabit, setNewHabit] = useState({ name: '', icon: '⭐', color: '#3b82f6' })
  const [editId, setEditId] = useState(null)
  const [viewDate, setViewDate] = useState(todayKey())

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }, [data])

  const { habits, completions } = data
  const todayDone = completions[viewDate] || []
  const streak = computeStreak(completions, habits)
  const last7 = getLast7Days()
  const isToday = viewDate === todayKey()

  function toggleHabit(habitId) {
    if (!isToday) return
    setData(prev => {
      const current = prev.completions[viewDate] || []
      const next = current.includes(habitId)
        ? current.filter(id => id !== habitId)
        : [...current, habitId]
      return { ...prev, completions: { ...prev.completions, [viewDate]: next } }
    })
  }

  function addHabit() {
    if (!newHabit.name.trim()) return
    const id = Date.now().toString()
    setData(prev => ({ ...prev, habits: [...prev.habits, { id, ...newHabit, name: newHabit.name.trim() }] }))
    setNewHabit({ name: '', icon: '⭐', color: '#3b82f6' })
    setShowAdd(false)
  }

  function deleteHabit(id) {
    setData(prev => ({
      ...prev,
      habits: prev.habits.filter(h => h.id !== id),
      completions: Object.fromEntries(
        Object.entries(prev.completions).map(([day, ids]) => [day, ids.filter(i => i !== id)])
      ),
    }))
  }

  function dayProgress(dateKey) {
    const done = completions[dateKey] || []
    return habits.length ? Math.round((done.filter(id => habits.some(h => h.id === id)).length / habits.length) * 100) : 0
  }

  const todayProgress = dayProgress(viewDate)
  const completedCount = todayDone.filter(id => habits.some(h => h.id === id)).length

  return (
    <div className="habit-tracker">
      <div className="habit-stats-row">
        <div className="habit-stat-card">
          <span className="habit-stat-icon">🔥</span>
          <div>
            <div className="habit-stat-value">{streak}</div>
            <div className="habit-stat-label">dias seguidos</div>
          </div>
        </div>
        <div className="habit-stat-card">
          <span className="habit-stat-icon">✅</span>
          <div>
            <div className="habit-stat-value">{completedCount}/{habits.length}</div>
            <div className="habit-stat-label">hoje</div>
          </div>
        </div>
        <div className="habit-stat-card">
          <span className="habit-stat-icon">📊</span>
          <div>
            <div className="habit-stat-value">{todayProgress}%</div>
            <div className="habit-stat-label">completo</div>
          </div>
        </div>
      </div>

      <div className="habit-week-row">
        {last7.map(day => {
          const pct = dayProgress(day)
          const isSelected = day === viewDate
          const isTodayDay = day === todayKey()
          return (
            <button
              key={day}
              className={`habit-day-btn${isSelected ? ' selected' : ''}${isTodayDay ? ' today' : ''}`}
              onClick={() => setViewDate(day)}
            >
              <span className="habit-day-label">
                {new Date(day + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)}
              </span>
              <span className="habit-day-num">
                {new Date(day + 'T12:00:00').getDate()}
              </span>
              <div className="habit-day-ring" style={{ '--pct': pct }}>
                <svg viewBox="0 0 32 32">
                  <circle cx="16" cy="16" r="13" className="ring-bg" />
                  <circle
                    cx="16" cy="16" r="13"
                    className="ring-fill"
                    strokeDasharray={`${pct * 0.817} 100`}
                    style={{ stroke: pct === 100 ? '#22c55e' : '#3b82f6' }}
                  />
                </svg>
                <span className="ring-pct">{pct > 0 ? `${pct}` : ''}</span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="habit-date-header">
        <h2>{isToday ? 'Hoje' : formatDate(viewDate)}</h2>
        {!isToday && <span className="habit-readonly-badge">somente visualização</span>}
        {todayProgress === 100 && isToday && (
          <span className="habit-done-badge">Tudo concluído!</span>
        )}
      </div>

      {habits.length === 0 ? (
        <div className="habit-empty">
          <span>Nenhum hábito cadastrado ainda.</span>
          <button className="habit-btn-add" onClick={() => setShowAdd(true)}>Adicionar primeiro hábito</button>
        </div>
      ) : (
        <div className="habit-list">
          {habits.map(habit => {
            const done = todayDone.includes(habit.id)
            return (
              <div
                key={habit.id}
                className={`habit-item${done ? ' done' : ''}`}
                onClick={() => toggleHabit(habit.id)}
                style={{ '--habit-color': habit.color }}
              >
                <div className="habit-check">
                  {done
                    ? <svg viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                    : null
                  }
                </div>
                <span className="habit-item-icon">{habit.icon}</span>
                <span className="habit-item-name">{habit.name}</span>
                {editId === habit.id
                  ? <button className="habit-btn-del" onClick={e => { e.stopPropagation(); deleteHabit(habit.id); setEditId(null) }}>Excluir</button>
                  : <button className="habit-btn-edit" onClick={e => { e.stopPropagation(); setEditId(editId === habit.id ? null : habit.id) }}>•••</button>
                }
              </div>
            )
          })}
        </div>
      )}

      {showAdd ? (
        <div className="habit-add-form">
          <h3>Novo hábito</h3>
          <div className="habit-add-row">
            <input
              className="habit-input"
              placeholder="Nome do hábito"
              value={newHabit.name}
              onChange={e => setNewHabit(p => ({ ...p, name: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && addHabit()}
              autoFocus
            />
          </div>
          <div className="habit-icon-picker">
            <span className="habit-picker-label">Ícone</span>
            <div className="habit-icon-grid">
              {ICONS.map(ic => (
                <button
                  key={ic}
                  className={`habit-icon-opt${newHabit.icon === ic ? ' selected' : ''}`}
                  onClick={() => setNewHabit(p => ({ ...p, icon: ic }))}
                >{ic}</button>
              ))}
            </div>
          </div>
          <div className="habit-color-picker">
            <span className="habit-picker-label">Cor</span>
            <div className="habit-color-grid">
              {COLORS.map(c => (
                <button
                  key={c}
                  className={`habit-color-opt${newHabit.color === c ? ' selected' : ''}`}
                  style={{ background: c }}
                  onClick={() => setNewHabit(p => ({ ...p, color: c }))}
                />
              ))}
            </div>
          </div>
          <div className="habit-add-actions">
            <button className="habit-btn-cancel" onClick={() => { setShowAdd(false); setNewHabit({ name: '', icon: '⭐', color: '#3b82f6' }) }}>Cancelar</button>
            <button className="habit-btn-save" onClick={addHabit} disabled={!newHabit.name.trim()}>Salvar</button>
          </div>
        </div>
      ) : (
        <button className="habit-btn-new" onClick={() => setShowAdd(true)}>
          <span>+</span> Novo hábito
        </button>
      )}
    </div>
  )
}
