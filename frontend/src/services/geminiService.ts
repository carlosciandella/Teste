import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
});

export interface Company {
  id: string;
  name: string;
  cnpj: string;
  phone: string;
  employees: number;
  revenueEstimate: string;
  description: string;
  address?: string;
  sector?: string;
  website?: string;
  reputationRating?: number;
  socialRelevance?: string;
  verifiedStatus?: 'verified' | 'pending' | 'unavailable';
}

export interface Analysis {
  risks: string[];
  pjOpportunities: string[];
  pfOpportunities: string[];
  actionPlan: string;
  conversionScore: number;
  financialHealth: 'excellent' | 'good' | 'moderate' | 'at-risk';
  competitiveSummary: string;
}

const companySchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      id:              { type: Type.STRING },
      name:            { type: Type.STRING },
      cnpj:            { type: Type.STRING },
      phone:           { type: Type.STRING },
      employees:       { type: Type.INTEGER },
      revenueEstimate: { type: Type.STRING },
      description:     { type: Type.STRING },
      address:         { type: Type.STRING },
      sector:          { type: Type.STRING },
      website:         { type: Type.STRING },
      reputationRating:{ type: Type.NUMBER },
      socialRelevance: { type: Type.STRING },
      verifiedStatus:  { type: Type.STRING, enum: ['verified', 'pending', 'unavailable'] },
    },
    required: ['id', 'name', 'cnpj', 'phone', 'employees', 'revenueEstimate', 'description'],
  },
};

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    risks:              { type: Type.ARRAY, items: { type: Type.STRING } },
    pjOpportunities:    { type: Type.ARRAY, items: { type: Type.STRING } },
    pfOpportunities:    { type: Type.ARRAY, items: { type: Type.STRING } },
    actionPlan:         { type: Type.STRING },
    conversionScore:    { type: Type.INTEGER },
    financialHealth:    { type: Type.STRING, enum: ['excellent', 'good', 'moderate', 'at-risk'] },
    competitiveSummary: { type: Type.STRING },
  },
  required: [
    'risks', 'pjOpportunities', 'pfOpportunities', 'actionPlan',
    'conversionScore', 'financialHealth', 'competitiveSummary',
  ],
};

const SYSTEM_INSTRUCTION = `Você é um especialista sênior em prospecção de alta renda e Wealth Management para assessores de investimentos de elite no Brasil. Sua missão é identificar empresas e sócios com alto potencial de liquidez (faturamento > R$ 10M ou crescimento acelerado).

REGRAS DE QUALIDADE:
- verifiedStatus 'verified' APENAS para dados confirmados por busca. 'pending' se parcialmente confirmado. 'unavailable' se não encontrado.
- CNPJ real e validado, ou retorne 'Consultar Receita Federal'.
- Telefone comercial atualizado, ou retorne 'Consultar Base'.
- conversionScore (0-100): propensão ao fechamento de negócio com assessoria de elite.
  90-100: liquidez imediata e sócios acessíveis.
  70-89: alto potencial, abordagem consultiva recomendada.
  50-69: potencial moderado, requer qualificação adicional.
  0-49: baixo potencial no momento.
- financialHealth: baseado em faturamento, crescimento e saúde setorial.`;

function handleApiError(error: unknown): never {
  const errorStr = JSON.stringify(error);
  if (errorStr.includes('RESOURCE_EXHAUSTED') || errorStr.includes('429')) {
    throw new Error('QUOTA_EXCEEDED');
  }
  throw error;
}

const CACHE_KEY_PREFIX = 'nexus_ai_v2_';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function makeCacheKey(...parts: string[]): string {
  return CACHE_KEY_PREFIX + parts.join('|').toLowerCase().replace(/\s+/g, '_').slice(0, 128);
}

function getCachedData<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { data, timestamp } = JSON.parse(raw);
    if (Date.now() - timestamp < CACHE_TTL_MS) return data as T;
  } catch {}
  return null;
}

function setCachedData(key: string, data: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {}
}

async function generateWithRetry(params: Parameters<typeof ai.models.generateContent>[0], retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (error: unknown) {
      const errorStr = JSON.stringify(error);
      if (errorStr.includes('RESOURCE_EXHAUSTED') || errorStr.includes('429')) {
        throw new Error('QUOTA_EXCEEDED');
      }
      const isTransient = errorStr.includes('503') || errorStr.includes('UNAVAILABLE') || errorStr.includes('500');
      if (attempt < retries && isTransient) {
        await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt)));
        continue;
      }
      throw error;
    }
  }
  throw new Error('Max retries exceeded');
}

function parseJsonResponse(text: string | undefined): unknown {
  if (!text) throw new Error('Empty response');
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  return JSON.parse(cleaned);
}

export async function searchCompanies(
  query: string,
  category: 'leads' | 'restaurants' | 'luxury_stores' = 'leads',
  excludeNames: string[] = [],
  searchType: 'city' | 'name' | 'id' = 'city',
): Promise<Company[]> {
  const cacheKey = makeCacheKey(
    'search', query, category, searchType,
    String(excludeNames.length),
    excludeNames.slice(0, 3).join(','),
  );
  const cached = getCachedData<Company[]>(cacheKey);
  if (cached) return cached;

  const categoryPrompt = {
    restaurants: "Foque em Restaurantes de Alto Padrão (Fine Dining, Steakhouses Premium, Cozinha Autoral). sector = 'Gastronomia Premium'.",
    luxury_stores: "Foque em Lojas de Alto Padrão, Grifes Internacionais e Joalherias. sector = 'Varejo de Luxo'.",
    leads: "Varredura ampla nos setores de maior liquidez: Tecnologia, Agronegócio, Saúde Privada, Indústria, Logística e Construção.",
  }[category];

  const excludePrompt = excludeNames.length > 0
    ? `NÃO inclua (já listadas): ${excludeNames.join(', ')}.` : '';

  const searchGoal = {
    city: `Prospecção profunda em ${query}, Brasil. Identifique até 15 empresas com faturamento acima de R$ 1M.`,
    name: `Pesquise especificamente a empresa "${query}" no Brasil. Inclua similares com nomes parecidos (máximo 5).`,
    id: `Pesquise pelo CNPJ ou Telefone "${query}" e retorne os dados reais dessa empresa.`,
  }[searchType];

  const prompt = `${searchGoal}

${categoryPrompt}
${excludePrompt}

PROTOCOLO OBRIGATÓRIO DE QUALIDADE:
1. Use busca para confirmar CNPJ e Telefone de cada empresa.
2. sector: setor em português (ex: "Tecnologia", "Agronegócio", "Saúde", "Indústria", "Varejo").
3. website: domínio oficial se encontrado (ex: "empresa.com.br"), ou omita o campo.
4. reputationRating: 0.0–5.0 baseado em Google, Reclame Aqui e avaliações online.
5. socialRelevance: 1 frase sobre presença digital e influência dos sócios no mercado.
6. employees: número estimado de colaboradores (inteiro).
7. revenueEstimate: faturamento anual estimado (ex: "R$ 5M – 20M/ano").
8. verifiedStatus: 'verified' se dados confirmados por busca, 'pending' se parcial, 'unavailable' se não encontrado.`;

  try {
    const response = await generateWithRetry({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: companySchema,
        tools: [{ googleSearch: {} }],
      },
    });

    const data = parseJsonResponse(response?.text);
    setCachedData(cacheKey, data);
    return data as Company[];
  } catch (error) {
    handleApiError(error);
  }
}

export async function analyzeCompany(company: Company): Promise<Analysis> {
  const cacheKey = makeCacheKey('analysis', company.id, company.cnpj);
  const cached = getCachedData<Analysis>(cacheKey);
  if (cached) return cached;

  const prompt = `ANÁLISE DE WEALTH MANAGEMENT — "${company.name}"
Setor: ${company.sector || 'Não informado'} | CNPJ: ${company.cnpj}
Faturamento: ${company.revenueEstimate} | Colaboradores: ${company.employees}
${company.address ? `Endereço: ${company.address}` : ''}
Descrição: ${company.description}

USE BUSCA para verificar:
- Gatilhos de liquidez recentes: M&A, expansão, contratos públicos, rodadas de investimento.
- Ações judiciais, passivos fiscais ou protestos relevantes.
- Perfil dos sócios: patrimônio estimado, cargos, presença em outros negócios.
- Posicionamento competitivo no setor.

ESTRUTURA DA ANÁLISE (seja específico, evite genéricos):
1. risks: Exatamente 3 riscos estratégicos específicos desta empresa (sucessão, alavancagem, setorial, regulatório, concentração de clientes).
2. pjOpportunities: Exatamente 4 soluções PJ customizadas (ex: "Crédito com Garantia de Recebíveis", "Hedge Cambial para importações", "Capital de Giro Estruturado", "FIDC para antecipação de receitas").
3. pfOpportunities: Exatamente 4 soluções PF para os sócios (ex: "Gestão de Patrimônio Offshore", "Previdência Privada VGBL", "Planejamento Sucessório", "Diversificação em Renda Variável").
4. actionPlan: Script de abordagem em 2-3 frases focado na "Dor de Liquidez" específica desta empresa. Mencione o nome da empresa e o setor.
5. conversionScore: 0–100 — propensão ao fechamento considerando setor, faturamento, momento e perfil dos sócios.
6. financialHealth: "excellent" (crescimento >20%, setor premium), "good" (estável e lucrativo), "moderate" (desafios pontuais), "at-risk" (setor em crise ou passivos relevantes).
7. competitiveSummary: 2–3 frases sobre posição competitiva, principais concorrentes e diferencial estratégico desta empresa.`;

  try {
    const response = await generateWithRetry({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: analysisSchema,
        tools: [{ googleSearch: {} }],
      },
    });

    const data = parseJsonResponse(response?.text);
    setCachedData(cacheKey, data);
    return data as Analysis;
  } catch (error) {
    handleApiError(error);
  }
}
