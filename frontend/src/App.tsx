import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search, Building2, Phone, Users, FileText, AlertTriangle, ChevronRight,
  Banknote, User, ArrowRight, RefreshCcw, TrendingDown, Loader2, MapPin,
  Target, ShieldCheck, Zap, Briefcase, Copy, Check, Download, Star,
  History, TrendingUp, ExternalLink, Utensils, ShoppingBag, Globe,
  Plus, Trash2, Coffee, ArrowUpDown, Filter, Activity,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Company, Analysis, searchCompanies, analyzeCompany } from './services/geminiService';

// ─── Helpers ────────────────────────────────────────────────────────────────

const SECTOR_COLORS: Record<string, string> = {
  tecnologia:        'bg-blue-500/10 text-blue-400 border-blue-500/20',
  agronegócio:       'bg-green-500/10 text-green-400 border-green-500/20',
  saúde:             'bg-rose-500/10 text-rose-400 border-rose-500/20',
  varejo:            'bg-purple-500/10 text-purple-400 border-purple-500/20',
  indústria:         'bg-orange-500/10 text-orange-400 border-orange-500/20',
  construção:        'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  logística:         'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  financeiro:        'bg-gold/10 text-gold border-gold/20',
  gastronomia:       'bg-pink-500/10 text-pink-400 border-pink-500/20',
  luxo:              'bg-gold/10 text-gold border-gold/20',
  serviços:          'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
};

function getSectorColor(sector?: string): string {
  if (!sector) return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
  const lower = sector.toLowerCase();
  for (const [key, cls] of Object.entries(SECTOR_COLORS)) {
    if (lower.includes(key)) return cls;
  }
  return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
}

function getHealthConfig(health: Analysis['financialHealth']) {
  const map = {
    excellent: { label: 'Saúde Excelente', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', dot: 'bg-emerald-400' },
    good:      { label: 'Saúde Boa',       color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/20',       dot: 'bg-blue-400' },
    moderate:  { label: 'Moderada',         color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20',     dot: 'bg-amber-400' },
    'at-risk': { label: 'Em Risco',         color: 'text-red-400',     bg: 'bg-red-500/10 border-red-500/20',         dot: 'bg-red-400' },
  };
  return map[health] ?? map.moderate;
}

function getScoreColor(score: number): string {
  if (score >= 75) return '#10b981';
  if (score >= 50) return '#d4af37';
  if (score >= 25) return '#f97316';
  return '#ef4444';
}

function getScoreLabel(score: number): string {
  if (score >= 75) return 'Alto Potencial';
  if (score >= 50) return 'Potencial Moderado';
  if (score >= 25) return 'Baixo Potencial';
  return 'Avaliar';
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

function ConversionScoreGauge({ score }: { score: number }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;
  const color = getScoreColor(score);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="9" />
          <motion.circle
            cx="50" cy="50" r={radius} fill="none"
            stroke={color} strokeWidth="9" strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-black text-white leading-none">{score}</span>
          <span className="text-[8px] font-black text-text-muted uppercase tracking-widest mt-0.5">Score</span>
        </div>
      </div>
      <span className="text-[10px] font-black uppercase tracking-wider" style={{ color }}>
        {getScoreLabel(score)}
      </span>
    </div>
  );
}

function FinancialHealthBadge({ health }: { health: Analysis['financialHealth'] }) {
  const { label, bg, dot } = getHealthConfig(health);
  return (
    <span className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${bg}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} animate-pulse`}></span>
      {label}
    </span>
  );
}

function SectorBadge({ sector }: { sector?: string }) {
  if (!sector) return null;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest border ${getSectorColor(sector)}`}>
      {sector}
    </span>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────

type SortBy = 'default' | 'rating' | 'score';
type FilterStatus = 'all' | 'verified' | 'pending' | 'unavailable';

export default function App() {
  const [city, setCity] = useState('');
  const [searchMode, setSearchMode] = useState<'city' | 'name' | 'id'>('city');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [filterTerm, setFilterTerm] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');
  const [activeCategory, setActiveCategory] = useState<'leads' | 'restaurants' | 'luxury_stores'>('leads');
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>('default');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [showSavedLeads, setShowSavedLeads] = useState(false);

  const [savedLeads, setSavedLeads] = useState<Company[]>(() => {
    try { return JSON.parse(localStorage.getItem('nexus_saved_leads') || '[]'); } catch { return []; }
  });
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('nexus_search_history') || '[]'); } catch { return []; }
  });

  useEffect(() => {
    localStorage.setItem('nexus_saved_leads', JSON.stringify(savedLeads));
  }, [savedLeads]);

  useEffect(() => {
    localStorage.setItem('nexus_search_history', JSON.stringify(searchHistory));
  }, [searchHistory]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileView === 'detail') {
        setSelectedCompany(null);
        setMobileView('list');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileView]);

  const handleReset = useCallback(() => {
    setCompanies([]);
    setCity('');
    setSelectedCompany(null);
    setAnalysis(null);
    setMobileView('list');
    setQuotaExceeded(false);
    setFilterTerm('');
    setSortBy('default');
    setFilterStatus('all');
  }, []);

  const handleSearch = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!city.trim()) return;
    setLoading(true);
    setCompanies([]);
    setSelectedCompany(null);
    setAnalysis(null);
    setMobileView('list');
    setQuotaExceeded(false);
    setFilterTerm('');
    setSortBy('default');

    if (searchMode === 'city' && !searchHistory.includes(city)) {
      setSearchHistory(prev => [city, ...prev].slice(0, 5));
    }

    try {
      const results = await searchCompanies(city, activeCategory, [], searchMode);
      setCompanies(results);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'QUOTA_EXCEEDED') setQuotaExceeded(true);
    } finally {
      setLoading(false);
    }
  }, [city, searchMode, activeCategory, searchHistory]);

  const handleLoadMore = useCallback(async () => {
    if (!city.trim() || loading || loadingMore) return;
    setLoadingMore(true);
    setQuotaExceeded(false);
    try {
      const excludeNames = companies.map(c => c.name);
      const results = await searchCompanies(city, activeCategory, excludeNames, searchMode);
      setCompanies(prev => [...prev, ...results]);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'QUOTA_EXCEEDED') setQuotaExceeded(true);
    } finally {
      setLoadingMore(false);
    }
  }, [city, loading, loadingMore, companies, activeCategory, searchMode]);

  const handleSelectCompany = useCallback(async (company: Company) => {
    setSelectedCompany(company);
    setAnalysis(null);
    setAnalyzing(true);
    setMobileView('detail');
    setQuotaExceeded(false);
    try {
      const result = await analyzeCompany(company);
      setAnalysis(result);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'QUOTA_EXCEEDED') setQuotaExceeded(true);
    } finally {
      setAnalyzing(false);
    }
  }, []);

  const filteredCompanies = useMemo(() => {
    const term = filterTerm.toLowerCase();
    return companies
      .filter(c =>
        c.name.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term) ||
        (c.sector || '').toLowerCase().includes(term),
      )
      .filter(c => filterStatus === 'all' || c.verifiedStatus === filterStatus);
  }, [companies, filterTerm, filterStatus]);

  const sortedCompanies = useMemo(() => {
    const list = [...filteredCompanies];
    if (sortBy === 'rating') return list.sort((a, b) => (b.reputationRating ?? 0) - (a.reputationRating ?? 0));
    if (sortBy === 'score') {
      return list.sort((a, b) => {
        const parse = (r: string) => {
          const m = r.match(/[\d,.]+/);
          return m ? parseFloat(m[0].replace(',', '.')) : 0;
        };
        return parse(b.revenueEstimate) - parse(a.revenueEstimate);
      });
    }
    return list;
  }, [filteredCompanies, sortBy]);

  const toggleSaveLead = useCallback((e: React.MouseEvent, company: Company) => {
    e.stopPropagation();
    setSavedLeads(prev => {
      const saved = prev.some(l => l.id === company.id);
      return saved ? prev.filter(l => l.id !== company.id) : [...prev, company];
    });
  }, []);

  const copyToClipboard = useCallback((text: string, field?: string) => {
    navigator.clipboard.writeText(text);
    if (field) {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, []);

  const exportToCSV = useCallback(() => {
    if (companies.length === 0) return;
    const headers = ['Nome', 'CNPJ', 'Setor', 'Fone', 'Colaboradores', 'Faturamento', 'Reputação', 'Status', 'Descrição'];
    const rows = companies.map(c =>
      [c.name, c.cnpj, c.sector || '', c.phone, c.employees, c.revenueEstimate,
       c.reputationRating ?? '', c.verifiedStatus || '', c.description]
        .map(v => `"${String(v).replace(/"/g, '""')}"`).join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `leads_${city || 'prospeccao'}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  }, [companies, city]);

  const isSaved = useCallback((id: string) => savedLeads.some(l => l.id === id), [savedLeads]);

  return (
    <div className="h-screen w-full flex flex-col bg-bg-light text-primary overflow-hidden selection:bg-gold/30">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="bg-accent-slate/80 backdrop-blur-xl text-white py-4 md:py-5 px-4 md:px-8 flex justify-between items-center border-b border-gold/20 shrink-0 shadow-2xl z-[60] relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-gold/50 to-transparent pointer-events-none" />
        <div onClick={handleReset} className="flex items-center gap-3 cursor-pointer group">
          <div className="w-10 h-10 rounded-xl bg-gold flex items-center justify-center shadow-lg shadow-gold/20 group-hover:scale-110 transition-transform duration-500">
            <Briefcase size={20} className="text-slate-950" />
          </div>
          <div className="flex flex-col -space-y-1">
            <span className="text-xl md:text-2xl font-display font-black tracking-tight text-white italic">Café</span>
            <span className="text-[10px] font-black tracking-[0.4em] text-gold uppercase ml-1">Prospecção</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {savedLeads.length > 0 && (
            <button
              onClick={() => setShowSavedLeads(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all ${showSavedLeads ? 'bg-gold/20 border-gold/50 text-gold' : 'bg-gold/10 border-gold/30 text-gold hover:bg-gold/20'}`}
            >
              <Star size={13} className="fill-gold" />
              <span className="text-[10px] font-black">{savedLeads.length} salvos</span>
            </button>
          )}
          <div className="advisor-pill flex items-center gap-2">
            <ShieldCheck size={14} className="text-gold" />
            <span className="hidden sm:inline">Assessor: Carlos Alberto</span>
            <span className="sm:hidden text-xs">Carlos</span>
          </div>
        </div>
      </header>

      {/* ── Saved Leads Panel ────────────────────────────────────────────── */}
      <AnimatePresence>
        {showSavedLeads && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-black/80 backdrop-blur-xl border-b border-gold/20 overflow-hidden shrink-0 z-50"
          >
            <div className="p-4 md:px-8">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Star size={14} className="text-gold fill-gold" />
                  <span className="text-xs font-black text-gold uppercase tracking-widest">Leads Salvos</span>
                </div>
                {savedLeads.length > 0 && (
                  <button
                    onClick={() => setSavedLeads([])}
                    className="text-[9px] text-red-500/60 hover:text-red-400 font-black uppercase tracking-widest flex items-center gap-1 transition-colors"
                  >
                    <Trash2 size={10} /> Limpar
                  </button>
                )}
              </div>
              {savedLeads.length === 0 ? (
                <p className="text-[10px] text-text-muted text-center py-2">Nenhum lead salvo.</p>
              ) : (
                <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                  {savedLeads.map(lead => (
                    <button
                      key={lead.id}
                      onClick={() => { setShowSavedLeads(false); handleSelectCompany(lead); }}
                      className="flex-shrink-0 flex flex-col gap-1 px-4 py-3 bg-white/5 border border-gold/20 rounded-xl hover:border-gold/50 hover:bg-gold/5 transition-all text-left min-w-[160px]"
                    >
                      <span className="text-[11px] font-black text-white leading-tight truncate w-full">{lead.name}</span>
                      <div className="flex items-center gap-1.5">
                        {lead.sector && <SectorBadge sector={lead.sector} />}
                        <span className="text-[9px] text-gold font-bold">{lead.revenueEstimate}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 relative flex overflow-hidden">

        {/* ── Sidebar / List View ──────────────────────────────────────────── */}
        <aside className={`
          absolute inset-0 z-40 bg-accent-slate/95 backdrop-blur-md lg:relative lg:inset-auto lg:z-auto lg:bg-accent-slate/30
          w-full lg:w-[420px] flex flex-col transition-transform duration-500 ease-out
          ${mobileView === 'detail' ? '-translate-x-full lg:translate-x-0' : 'translate-x-0'}
        `}>
          <div className="p-4 lg:px-5 lg:py-4 shrink-0 space-y-3 bg-accent-slate/50 border-b border-border-main/50 relative">
            <div className="flex items-center justify-between mb-2">
              <div onClick={handleReset} className="text-[10px] font-black text-gold uppercase tracking-[0.3em] cursor-pointer hover:text-white transition-colors">
                Café Prospecção
              </div>
              {(companies.length > 0 || city) && (
                <button
                  onClick={handleReset}
                  className="px-3 py-1 bg-slate-900 border border-border-main rounded-lg text-[9px] font-black text-slate-400 hover:text-gold hover:border-gold/30 uppercase tracking-widest flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                >
                  <RefreshCcw size={10} className="text-gold" /> Nova Procura
                </button>
              )}
            </div>

            {/* Category Switcher */}
            <div className="flex gap-1 p-1 bg-black/40 rounded-xl border border-border-main/50">
              {([['leads', Briefcase, 'MERCADO'], ['restaurants', Utensils, 'VIP REST.'], ['luxury_stores', ShoppingBag, 'LUXURY']] as const).map(([cat, Icon, label]) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-bold transition-all ${activeCategory === cat ? 'bg-gold text-slate-950 shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <Icon size={12} /> {label}
                </button>
              ))}
            </div>

            {/* Search Mode Selector */}
            <div className="flex gap-1 p-1 bg-black/40 rounded-xl border border-border-main/50">
              {([['city', MapPin, 'CIDADE'], ['name', Building2, 'NOME'], ['id', FileText, 'CNPJ/FONE']] as const).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  onClick={() => setSearchMode(mode)}
                  className={`flex-1 flex flex-col items-center justify-center gap-1 py-2 rounded-lg text-[9px] font-black transition-all ${searchMode === mode ? 'search-tab-active' : 'search-tab-inactive'}`}
                >
                  <Icon size={12} /> {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSearch} className="flex flex-col gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-gold/60 tracking-widest ml-1">
                  {searchMode === 'city' ? 'Local de Prospecção' : searchMode === 'name' ? 'Nome da Empresa' : 'Identificador Único'}
                </label>
                <div className="relative group">
                  {searchMode === 'city' && <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-gold transition-colors" size={16} />}
                  {searchMode === 'name' && <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-gold transition-colors" size={16} />}
                  {searchMode === 'id' && <Target className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-gold transition-colors" size={16} />}
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder={
                      searchMode === 'city' ? 'Ex: São Paulo - SP' :
                      searchMode === 'name' ? 'Ex: Tech Solutions Ltda' :
                      'Ex: 00.000.000/0001-00'
                    }
                    className="input-field w-full pl-11 shadow-inner placeholder:text-text-muted/40 text-base lg:text-sm"
                  />
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={loading}
                className="btn-search flex items-center justify-center gap-3 py-4 text-sm"
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : (
                  <>
                    {searchMode === 'city' ? <Zap size={18} /> : <Search size={18} />}
                    <span className="tracking-widest">
                      {searchMode === 'city' ? 'INICIAR PROSPECÇÃO' : 'LOCALIZAR EMPRESA'}
                    </span>
                  </>
                )}
              </motion.button>
            </form>

            <AnimatePresence>
              {searchHistory.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className="flex flex-wrap gap-2 overflow-hidden"
                >
                  {searchHistory.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => setCity(h)}
                      className="text-[9px] px-2.5 py-1 bg-slate-900 border border-border-main rounded-md text-slate-400 hover:text-white hover:border-gold/30 transition-all font-medium"
                    >
                      {h}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* List Area */}
          <div className="flex flex-col gap-3 flex-1 overflow-hidden p-4 lg:p-5 pb-0">
            <div className="space-y-2.5 shrink-0">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase text-text-muted tracking-widest">
                  Leads Qualificados
                  {companies.length > 0 && <span className="ml-2 text-gold">{sortedCompanies.length}/{companies.length}</span>}
                </label>
                {companies.length > 0 && (
                  <button onClick={exportToCSV} className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1.5 font-bold transition-all">
                    <Download size={13} /> CSV
                  </button>
                )}
              </div>

              {/* Filter + Sort Row */}
              {companies.length > 0 && (
                <div className="flex gap-2">
                  <div className="relative group flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-gold transition-colors" size={13} />
                    <input
                      type="text"
                      value={filterTerm}
                      onChange={e => setFilterTerm(e.target.value)}
                      placeholder="Filtrar base..."
                      className="w-full bg-black/40 border border-border-main/50 rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none focus:border-gold/30 transition-all placeholder:text-text-muted/30"
                    />
                  </div>
                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={e => setSortBy(e.target.value as SortBy)}
                      className="appearance-none bg-black/40 border border-border-main/50 rounded-xl py-2.5 pl-3 pr-7 text-[10px] font-black text-slate-400 outline-none focus:border-gold/30 cursor-pointer"
                    >
                      <option value="default">Padrão</option>
                      <option value="rating">Rating</option>
                      <option value="score">Faturamento</option>
                    </select>
                    <ArrowUpDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Status Filter Pills */}
              {companies.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {(['all', 'verified', 'pending', 'unavailable'] as const).map(status => (
                    <button
                      key={status}
                      onClick={() => setFilterStatus(status)}
                      className={`flex-shrink-0 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border ${
                        filterStatus === status
                          ? 'bg-gold text-slate-950 border-gold'
                          : 'bg-black/40 border-border-main/50 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {status === 'all' ? 'Todos' : status === 'verified' ? '✓ Auditado' : status === 'pending' ? '⏳ Pendente' : '? Indisponível'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5 overflow-y-auto pr-1 pb-6 custom-scrollbar flex-1">
              {quotaExceeded && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-6 rounded-3xl bg-red-500/10 border border-red-500/20 text-center space-y-3"
                >
                  <AlertTriangle className="mx-auto text-red-500" size={32} />
                  <h5 className="text-xs font-black text-white uppercase tracking-widest">Limite de Inteligência Excedido</h5>
                  <p className="text-[10px] text-red-400 font-bold leading-relaxed">
                    A cota diária de prospecção da IA foi atingida. Aguarde alguns instantes ou tente amanhã.
                  </p>
                </motion.div>
              )}

              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="p-4 rounded-xl border border-border-main/50 bg-accent-slate/5 animate-pulse">
                    <div className="h-3 w-2/3 bg-slate-800 rounded mb-3" />
                    <div className="h-2 w-1/3 bg-slate-900 rounded mb-2" />
                    <div className="h-2 w-1/2 bg-slate-900 rounded" />
                  </div>
                ))
              ) : sortedCompanies.map(company => (
                <motion.div
                  key={company.id}
                  layoutId={`card-${company.id}`}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleSelectCompany(company)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all group relative overflow-hidden backdrop-blur-sm ${
                    selectedCompany?.id === company.id
                      ? 'border-gold bg-gold/10 ring-1 ring-gold/20'
                      : 'border-white/5 bg-white/5 hover:border-gold/30 hover:bg-white/10'
                  }`}
                >
                  <div className="absolute top-0 right-0 p-6 bg-gradient-to-bl from-gold/5 to-transparent pointer-events-none" />
                  <div className="flex justify-between items-start gap-3 relative z-10">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-[13px] font-bold leading-tight text-white group-hover:text-gold transition-colors truncate">{company.name}</h4>
                      {company.sector && (
                        <div className="mt-1.5">
                          <SectorBadge sector={company.sector} />
                        </div>
                      )}
                    </div>
                    <button
                      onClick={e => toggleSaveLead(e, company)}
                      className={`shrink-0 p-1 rounded-full transition-all ${isSaved(company.id) ? 'text-gold scale-125' : 'text-white/20 hover:text-gold/50'}`}
                    >
                      <Star size={14} fill={isSaved(company.id) ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="flex justify-between items-end mt-3 relative z-10">
                    <div className="flex flex-col gap-1.5 font-sans">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="revenue-tag">{company.revenueEstimate}</span>
                        {company.reputationRating != null && (
                          <span className="flex items-center gap-1 text-[10px] font-black text-gold bg-gold/10 px-2 py-1 rounded-lg border border-gold/20">
                            <Star size={10} fill="currentColor" /> {company.reputationRating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="text-[9px] uppercase text-text-muted font-black tracking-widest opacity-60">
                          CNPJ: {company.cnpj}
                        </p>
                        {company.verifiedStatus === 'verified' && (
                          <span className="flex items-center gap-1 text-[8px] font-black text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded border border-green-500/20">
                            <ShieldCheck size={8} /> Auditado
                          </span>
                        )}
                        {company.verifiedStatus === 'pending' && (
                          <span className="flex items-center gap-1 text-[8px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                            <History size={8} /> Pendente
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500 ${selectedCompany?.id === company.id ? 'bg-gold text-slate-950 translate-x-1 shadow-lg shadow-gold/20' : 'bg-white/5 text-white/20 opacity-0 group-hover:opacity-100 group-hover:translate-x-1'}`}>
                      <ArrowRight size={14} />
                    </div>
                  </div>
                </motion.div>
              ))}

              {sortedCompanies.length > 0 && !loading && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="pb-4">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    whileHover={{ y: -2 }}
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="w-full py-4 rounded-2xl border border-gold/20 bg-gold/5 hover:bg-gold/10 hover:border-gold/40 transition-all flex flex-col items-center justify-center gap-2 group shadow-xl"
                  >
                    {loadingMore ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="animate-spin text-gold" size={16} />
                        <span className="text-[10px] font-black text-gold uppercase tracking-[0.2em]">Consultando Base...</span>
                      </div>
                    ) : (
                      <>
                        <div className="p-2 rounded-full bg-gold/10 group-hover:bg-gold/20 text-gold transition-all">
                          <Plus size={18} />
                        </div>
                        <span className="text-[10px] font-black text-gold uppercase tracking-[0.3em]">Deep Search: Carregar Mais</span>
                      </>
                    )}
                  </motion.button>
                </motion.div>
              )}

              {companies.length === 0 && !loading && (
                <div className="flex flex-col items-center justify-center pt-16 text-center px-8 opacity-40">
                  <div className="p-6 rounded-full bg-slate-900 mb-4 border border-border-main">
                    <Target size={40} className="text-slate-500" />
                  </div>
                  <p className="text-[11px] text-text-muted font-bold uppercase tracking-widest leading-relaxed">
                    Defina a zona de prospecção acima para carregar o mercado
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* ── Detail View ─────────────────────────────────────────────────── */}
        <section className={`
          fixed inset-0 lg:relative z-50 lg:z-auto bg-[#080d1a] lg:flex-1 flex flex-col transition-all duration-500 ease-in-out
          ${mobileView === 'detail' ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
        `}>
          {/* Nav Bar */}
          <div className="p-4 bg-accent-slate/90 backdrop-blur-2xl border-b border-border-main shrink-0 flex items-center justify-between shadow-2xl z-[70]">
            {selectedCompany ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { setSelectedCompany(null); setMobileView('list'); }}
                  className="px-5 py-2.5 bg-gold text-slate-950 border border-gold/50 rounded-2xl font-black text-[10px] md:text-[11px] flex items-center gap-2 transition-all shadow-[0_10px_30px_-10px_rgba(212,175,55,0.4)] active:scale-95 group hover:shadow-gold/60"
                >
                  <ArrowRight size={18} className="rotate-180 group-hover:-translate-x-1 transition-transform" />
                  <span className="tracking-widest">VOLTAR</span>
                </button>
                <div className="flex flex-col border-l border-border-main/50 pl-3">
                  <span className="text-[8px] font-black text-gold/60 uppercase tracking-widest leading-none mb-1">Dossiê Estratégico</span>
                  <span className="text-[11px] font-black text-white uppercase tracking-wider truncate max-w-[120px] sm:max-w-xs">{selectedCompany.name}</span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[0.3em]">
                <Zap size={14} className="text-gold/30" /> Intelligence Terminal Active
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="text-[10px] font-black text-text-muted uppercase tracking-[0.3em] hidden md:block opacity-30">Café v3.1</div>
              {selectedCompany && (
                <button
                  onClick={handleReset}
                  className="hidden sm:flex items-center gap-2 px-5 py-2.5 bg-gold text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gold/80 transition-all shadow-lg shadow-gold/20"
                >
                  <RefreshCcw size={14} /> Nova Pesquisa
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 p-4 md:p-8 overflow-y-auto custom-scrollbar bg-[#080d1a]">
            <AnimatePresence mode="wait">
              {!selectedCompany ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="h-full flex flex-col items-center justify-center text-text-muted"
                >
                  <div className="relative group">
                    <div className="absolute inset-0 bg-gold/5 blur-[80px] rounded-full group-hover:bg-gold/10 transition-all" />
                    <div className="relative p-14 lg:p-24 rounded-full border-2 border-dashed border-border-main/50 bg-black/40 flex items-center justify-center transition-all duration-700">
                      <Coffee size={100} strokeWidth={0.5} className="opacity-10 scale-125 md:scale-150 text-gold group-hover:scale-110 transition-transform duration-700" />
                    </div>
                  </div>
                  <h3 className="mt-12 text-2xl font-display italic font-black text-white tracking-widest text-center">Café Prospecção</h3>
                  <p className="text-[10px] lg:text-xs mt-4 opacity-40 text-center max-w-[320px] leading-relaxed uppercase font-black tracking-[0.2em]">
                    Selecione um lead na barra lateral para analisar o dossiê estratégico
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key={selectedCompany.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 120 }}
                  className="flex flex-col gap-6 max-w-5xl mx-auto w-full pb-16"
                >
                  {/* ── Strategic Identity Card ── */}
                  <div className="glass-panel p-8 lg:p-14 rounded-[3rem] border-white/5 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-80 h-80 bg-gold/5 blur-[120px] rounded-full -mr-32 -mt-32 pointer-events-none" />
                    <div className="relative z-10 flex flex-col gap-10">
                      <div className="flex flex-col md:flex-row justify-between items-start gap-10">
                        <div className="flex-1 space-y-4">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="bg-gold/10 text-gold text-[10px] font-black px-4 py-1.5 rounded-full border border-gold/20 uppercase tracking-widest">
                              Status: Prospecção Ativa
                            </span>
                            {selectedCompany.sector && <SectorBadge sector={selectedCompany.sector} />}
                            <span className="text-[10px] font-black text-gold/30 uppercase tracking-widest">SID: {selectedCompany.id}</span>
                          </div>
                          <h1 className="text-4xl lg:text-6xl font-display italic font-black text-white tracking-tighter leading-[0.9]">
                            {selectedCompany.name}
                          </h1>
                          <p className="text-cream/60 text-base lg:text-xl leading-relaxed max-w-3xl font-medium">
                            {selectedCompany.description}
                          </p>
                          {selectedCompany.website && (
                            <a
                              href={`https://${selectedCompany.website.replace(/^https?:\/\//, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 text-[10px] font-black text-blue-400 hover:text-blue-300 uppercase tracking-widest transition-colors"
                            >
                              <Globe size={12} /> {selectedCompany.website} <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                        <div className="flex flex-col items-center gap-4 self-center sm:self-start">
                          <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="revenue-tag py-4 px-10 text-2xl lg:text-4xl font-display italic font-black tracking-tighter shadow-2xl shadow-gold/10"
                          >
                            {selectedCompany.revenueEstimate}
                          </motion.div>
                          <div className="flex flex-col items-center gap-2">
                            {selectedCompany.verifiedStatus === 'verified' ? (
                              <div className="flex items-center gap-2 text-green-500 bg-green-500/10 px-3 py-1 rounded-full border border-green-500/20 text-[10px] font-black">
                                <ShieldCheck size={14} /> Dados Auditados
                              </div>
                            ) : selectedCompany.verifiedStatus === 'pending' ? (
                              <div className="flex items-center gap-2 text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20 text-[10px] font-black">
                                <History size={14} /> Verificação Pendente
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 text-slate-500 bg-slate-500/10 px-3 py-1 rounded-full border border-slate-500/20 text-[10px] font-black">
                                <AlertTriangle size={14} /> Info Indisponível
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-10 border-t border-border-main/40">
                        <div className="flex items-center gap-4 bg-black/40 px-5 py-4 rounded-2xl border border-border-main/50 hover:bg-black/60 transition-colors group">
                          <div className="p-2.5 rounded-lg bg-gold/10 text-gold group-hover:scale-110 transition-transform">
                            <Star size={18} fill={selectedCompany.reputationRating ? 'currentColor' : 'none'} />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Reputação</span>
                            <span className="font-bold text-sm text-white">{selectedCompany.reputationRating ? `${selectedCompany.reputationRating.toFixed(1)} / 5.0` : 'Pendente'}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 bg-black/40 px-5 py-4 rounded-2xl border border-border-main/50 hover:bg-black/60 transition-colors group">
                          <div className="p-2.5 rounded-lg bg-gold/10 text-gold group-hover:scale-110 transition-transform">
                            <Users size={18} />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Colaboradores</span>
                            <span className="font-bold text-sm text-white">{selectedCompany.employees > 0 ? selectedCompany.employees.toLocaleString('pt-BR') : 'Verificar'}</span>
                          </div>
                        </div>
                        <div
                          onClick={() => copyToClipboard(selectedCompany.phone, 'phone')}
                          className="flex items-center gap-4 bg-black/40 px-5 py-4 rounded-2xl border border-border-main/50 hover:border-gold/30 hover:bg-black/60 transition-all group cursor-pointer"
                        >
                          <div className="p-2.5 rounded-lg bg-gold/10 text-gold group-hover:scale-110 transition-transform">
                            {copiedField === 'phone' ? <Check size={18} /> : <Phone size={18} />}
                          </div>
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Central</span>
                            <span className="font-bold text-sm text-white truncate">{selectedCompany.phone}</span>
                          </div>
                          <Copy size={11} className={`shrink-0 transition-colors ${copiedField === 'phone' ? 'text-success' : 'text-slate-700 group-hover:text-gold'}`} />
                        </div>
                        <div
                          onClick={() => copyToClipboard(selectedCompany.cnpj, 'cnpj')}
                          className="flex items-center gap-4 bg-black/40 px-5 py-4 rounded-2xl border border-border-main/50 hover:border-gold/30 hover:bg-black/60 transition-all group cursor-pointer"
                        >
                          <div className="p-2.5 rounded-lg bg-gold/10 text-gold group-hover:scale-110 transition-transform">
                            {copiedField === 'cnpj' ? <Check size={18} /> : <FileText size={18} />}
                          </div>
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Documento</span>
                            <span className="font-bold text-sm text-white truncate">{selectedCompany.cnpj}</span>
                          </div>
                          <Copy size={11} className={`shrink-0 transition-colors ${copiedField === 'cnpj' ? 'text-success' : 'text-slate-700 group-hover:text-gold'}`} />
                        </div>
                      </div>

                      {selectedCompany.address && (
                        <div className="mt-2 rounded-3xl p-8 bg-slate-900/60 border border-border-main/60 relative shadow-2xl overflow-hidden group">
                          <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none group-hover:scale-110 transition-transform">
                            <MapPin size={150} />
                          </div>
                          <div className="relative z-10 space-y-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center text-gold">
                                <MapPin size={20} />
                              </div>
                              <h4 className="text-sm font-black text-white uppercase tracking-widest">Localização Estratégica</h4>
                            </div>
                            <p className="text-xl font-bold text-slate-100 max-w-2xl">{selectedCompany.address}</p>
                            <div className="pt-4 flex flex-wrap gap-4">
                              <span className="px-4 py-2 rounded-xl bg-black/40 border border-border-main text-[10px] font-black text-white uppercase tracking-widest">Zona Comercial Ativa</span>
                              <span className="px-4 py-2 rounded-xl bg-black/40 border border-border-main text-[10px] font-black text-white uppercase tracking-widest">Polo Regional de Riqueza</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ── Analysis Loading ── */}
                  {analyzing ? (
                    <div className="bg-slate-900/60 border border-border-main rounded-[2.5rem] p-16 md:p-24 text-center relative overflow-hidden">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(212,175,55,0.05),transparent)] animate-pulse pointer-events-none" />
                      <div className="flex justify-center mb-10 relative z-10">
                        <div className="relative">
                          <div className="w-28 h-28 border-2 border-gold/10 rounded-full flex items-center justify-center">
                            <Loader2 className="animate-spin text-gold" size={56} />
                          </div>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <Zap size={28} className="text-gold animate-pulse" />
                          </div>
                        </div>
                      </div>
                      <h3 className="text-2xl font-black text-white uppercase tracking-[0.5em] mb-6 relative z-10">Pesquisa de Elite</h3>
                      <div className="flex flex-col items-center gap-4 relative z-10">
                        <p className="text-xs md:text-sm text-gold/80 max-w-sm mx-auto font-black uppercase tracking-widest leading-relaxed">
                          Sincronizando dados com a Receita Federal e analisando histórico de liquidez...
                        </p>
                        <p className="text-[10px] text-slate-500 max-w-xs mx-auto font-medium leading-relaxed italic">
                          "A assertividade na abordagem começa com a precisão dos dados."
                        </p>
                      </div>
                    </div>
                  ) : quotaExceeded && !analysis ? (
                    <div className="bg-red-500/5 border border-red-500/20 rounded-[2.5rem] p-16 md:p-24 text-center">
                      <AlertTriangle className="mx-auto text-red-500 mb-6" size={48} />
                      <h3 className="text-2xl font-black text-white uppercase tracking-[0.4em] mb-4">Radar em Manutenção</h3>
                      <p className="text-xs md:text-sm text-red-400 max-w-sm mx-auto font-black leading-relaxed">
                        O sistema de análise profunda atingiu o limite de requisições. Prossiga com as informações básicas já carregadas ou aguarde a reinicialização da cota.
                      </p>
                    </div>
                  ) : analysis && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 mt-4">

                      {/* ── Score + Health Banner ── */}
                      <div className="glass-panel rounded-[2.5rem] p-8 md:p-10 border-white/5 flex flex-col sm:flex-row items-center justify-around gap-8">
                        <ConversionScoreGauge score={analysis.conversionScore} />
                        <div className="hidden sm:block w-px h-24 bg-border-main/50" />
                        <div className="flex flex-col items-center gap-3">
                          <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">Saúde Financeira</span>
                          <FinancialHealthBadge health={analysis.financialHealth} />
                          <p className="text-[10px] text-text-muted text-center max-w-[200px] leading-relaxed">
                            {analysis.financialHealth === 'excellent' && 'Empresa em expansão com alta liquidez.'}
                            {analysis.financialHealth === 'good' && 'Operação estável e rentável.'}
                            {analysis.financialHealth === 'moderate' && 'Desafios pontuais identificados.'}
                            {analysis.financialHealth === 'at-risk' && 'Requer análise aprofundada antes da abordagem.'}
                          </p>
                        </div>
                        <div className="hidden sm:block w-px h-24 bg-border-main/50" />
                        <div className="flex flex-col items-center gap-3">
                          <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">Setor</span>
                          <SectorBadge sector={selectedCompany.sector ?? 'Não Informado'} />
                          {selectedCompany.socialRelevance && (
                            <p className="text-[10px] text-text-muted text-center max-w-[200px] leading-relaxed italic">
                              "{selectedCompany.socialRelevance}"
                            </p>
                          )}
                        </div>
                      </div>

                      {/* ── Risks + Opportunities ── */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                        <div className="bg-slate-900/80 border border-border-main rounded-[2.5rem] p-8 relative overflow-hidden group">
                          <div className="absolute -bottom-4 -right-4 opacity-[0.03] group-hover:scale-110 transition-transform text-red-500 pointer-events-none">
                            <AlertTriangle size={150} />
                          </div>
                          <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500 shadow-lg shadow-red-900/10">
                              <AlertTriangle size={24} />
                            </div>
                            <h3 className="font-black text-white tracking-widest text-xs uppercase">Mapa de Fragilidades</h3>
                          </div>
                          <div className="space-y-4">
                            {analysis.risks.map((risk, i) => (
                              <div key={i} className="flex gap-4 items-start p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-red-500/20 transition-all">
                                <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-2 shrink-0 shadow-sm shadow-red-500/50" />
                                <p className="text-sm text-slate-300 leading-relaxed font-medium">{risk}</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="bg-slate-900/80 border border-border-main rounded-[2.5rem] p-8 relative overflow-hidden group">
                          <div className="absolute -bottom-4 -right-4 opacity-[0.03] group-hover:scale-110 transition-transform text-blue-500 pointer-events-none">
                            <Target size={150} />
                          </div>
                          <div className="flex items-center gap-4 mb-8">
                            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 shadow-lg shadow-blue-900/10">
                              <TrendingUp size={24} />
                            </div>
                            <h3 className="font-black text-white tracking-widest text-xs uppercase">Estratégia de Intervenção</h3>
                          </div>
                          <div className="space-y-4">
                            {analysis.pjOpportunities.map((op, i) => (
                              <div key={i} className="flex gap-4 items-start p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-blue-500/20 transition-all">
                                <div className="w-5 h-5 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0">
                                  <ChevronRight size={14} />
                                </div>
                                <p className="text-sm text-slate-100 leading-relaxed font-black">{op}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* ── Competitive Summary ── */}
                      <div className="bg-slate-900/60 border border-border-main/60 rounded-[2.5rem] p-8 md:p-12 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-10 opacity-[0.02] pointer-events-none group-hover:scale-110 transition-transform">
                          <Activity size={180} />
                        </div>
                        <div className="flex items-center gap-4 mb-8 relative z-10">
                          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 shadow-lg">
                            <TrendingUp size={24} />
                          </div>
                          <div>
                            <h3 className="font-black text-white tracking-widest text-xs uppercase">Posicionamento Competitivo</h3>
                            <p className="text-[9px] text-text-muted uppercase tracking-widest mt-0.5">Análise de mercado e diferencial estratégico</p>
                          </div>
                        </div>
                        <p className="text-lg md:text-xl text-cream/70 leading-relaxed font-medium italic relative z-10 pl-6 border-l-2 border-indigo-500/30">
                          {analysis.competitiveSummary}
                        </p>
                      </div>

                      {/* ── Portfolio Hub ── */}
                      <div className="bg-black/60 border border-border-main/50 p-8 md:p-14 rounded-[3rem] shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-10 opacity-[0.02] pointer-events-none group-hover:scale-110 transition-transform">
                          <Coffee size={180} />
                        </div>
                        <div className="flex flex-col md:flex-row items-center justify-between mb-12 gap-8 relative z-10">
                          <div className="flex items-center gap-5">
                            <div className="w-14 h-14 rounded-2xl bg-gold/10 flex items-center justify-center text-gold shadow-lg shadow-gold/10">
                              <Banknote size={28} />
                            </div>
                            <h4 className="text-base md:text-xl font-display italic font-black uppercase tracking-[0.2em] text-white">Match Dossiê Café</h4>
                          </div>
                          <div className="hidden md:block h-[1px] flex-1 bg-gold/10 mx-8" />
                          <span className="text-[10px] text-gold flex items-center gap-2 uppercase font-black px-6 py-3 bg-gold/10 rounded-full border border-gold/20 tracking-widest shadow-xl">
                            <Zap size={14} className="animate-pulse" /> ALTA CONVERSÃO DETECTADA
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20 relative z-10">
                          <div className="space-y-8">
                            <div className="flex items-center gap-4 border-b border-border-main/30 pb-4">
                              <div className="w-8 h-8 rounded-lg bg-gold/10 flex items-center justify-center text-gold">
                                <Building2 size={16} />
                              </div>
                              <h5 className="text-sm font-black text-white uppercase tracking-widest">Soluções Empresa (PJ)</h5>
                            </div>
                            <div className="flex flex-col gap-3">
                              {analysis.pjOpportunities.map((op, i) => (
                                <motion.div
                                  key={i}
                                  whileHover={{ x: 5 }}
                                  className="px-6 py-4 bg-coffee/40 border border-border-main/40 rounded-2xl text-[13px] font-bold text-cream/70 hover:border-gold/50 hover:bg-gold/5 transition-all flex items-center justify-between group/item"
                                >
                                  {op}
                                  <ArrowRight size={12} className="text-gold opacity-0 group-hover/item:opacity-50 -translate-x-2 group-hover/item:translate-x-0 transition-all shrink-0 ml-2" />
                                </motion.div>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-8">
                            <div className="flex items-center gap-4 border-b border-border-main/30 pb-4">
                              <div className="w-8 h-8 rounded-lg bg-gold/10 flex items-center justify-center text-gold">
                                <User size={16} />
                              </div>
                              <h5 className="text-sm font-black text-white uppercase tracking-widest">Gestão de Sócios (PF)</h5>
                            </div>
                            <div className="flex flex-col gap-3">
                              {analysis.pfOpportunities.map((op, i) => (
                                <motion.div
                                  key={i}
                                  whileHover={{ x: 5 }}
                                  className="flex items-center justify-between px-6 py-4 bg-gold/5 border border-gold/10 rounded-2xl text-[13px] font-bold text-gold/90 hover:bg-gold/10 transition-all"
                                >
                                  <div className="flex items-center gap-3">
                                    <Check size={16} className="text-gold shrink-0" />
                                    {op}
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* ── Pitch Script ── */}
                      <div className="glass-panel p-8 md:p-14 rounded-[3.5rem] border-white/5 relative group overflow-hidden shadow-2xl">
                        <div className="absolute top-10 right-10 text-gold/5 pointer-events-none group-hover:scale-125 transition-transform duration-700">
                          <Coffee size={140} />
                        </div>
                        <div className="relative z-10 flex flex-col gap-10">
                          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
                            <div className="space-y-3">
                              <h6 className="text-[12px] font-black uppercase text-gold tracking-[0.4em]">Pitch de Alta Conversão</h6>
                              <p className="text-sm text-text-muted font-bold tracking-tight">Roteiro estratégico para o Assessor Carlos Alberto</p>
                            </div>
                            <button
                              onClick={() => copyToClipboard(analysis.actionPlan)}
                              className="w-full lg:w-auto flex items-center justify-center gap-4 px-10 py-5 bg-gold text-slate-950 rounded-[1.5rem] font-black text-sm hover:translate-y-[-2px] active:scale-95 transition-all shadow-2xl shadow-gold/30 uppercase tracking-widest"
                            >
                              {copied ? <Check size={18} /> : <Copy size={18} />}
                              {copied ? 'COPIADO COM SUCESSO' : 'COPIAR ROTEIRO'}
                            </button>
                          </div>
                          <div className="relative">
                            <div className="absolute -left-6 top-0 bottom-0 w-1.5 bg-gold/30 rounded-full" />
                            <p className="text-xl md:text-2xl text-cream leading-relaxed italic font-display font-black pl-8 pr-12">
                              "{analysis.actionPlan}"
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* ── External Links ── */}
                      <div className="flex flex-col sm:flex-row items-center justify-center gap-8 opacity-40 hover:opacity-100 transition-opacity duration-500">
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(selectedCompany.name + ' ' + city)}`}
                          target="_blank" rel="noreferrer"
                          className="text-[10px] font-black uppercase tracking-[0.4em] text-white flex items-center gap-4 hover:text-gold transition-colors"
                        >
                          Busca Profunda <ExternalLink size={14} />
                        </a>
                        <div className="hidden sm:block w-2 h-2 bg-gold/20 rounded-full" />
                        <a
                          href={`https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(selectedCompany.name)}`}
                          target="_blank" rel="noreferrer"
                          className="text-[10px] font-black uppercase tracking-[0.4em] text-white flex items-center gap-4 hover:text-gold transition-colors"
                        >
                          LinkedIn Prospect <ExternalLink size={14} />
                        </a>
                        <div className="hidden sm:block w-2 h-2 bg-gold/20 rounded-full" />
                        <a
                          href={`https://www.receitaws.com.br/v1/cnpj/${selectedCompany.cnpj.replace(/\D/g, '')}`}
                          target="_blank" rel="noreferrer"
                          className="text-[10px] font-black uppercase tracking-[0.4em] text-white flex items-center gap-4 hover:text-gold transition-colors"
                        >
                          Consulta CNPJ <ExternalLink size={14} />
                        </a>
                      </div>

                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>

      {/* ── Global Toast ── */}
      <AnimatePresence>
        {copied && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 bg-gold text-slate-950 rounded-full font-black text-[10px] uppercase tracking-widest shadow-2xl flex items-center gap-2"
          >
            <Check size={14} /> Roteiro Copiado!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
