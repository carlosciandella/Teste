import re
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from risk_analysis import analyze_risk

app = FastAPI(title="Company Search API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_BRASILAPI = "https://brasilapi.com.br/api/cnpj/v1"
_BRASILIO = "https://brasil.io/api/dataset/socios-brasil/empresas/data/"


def _clean_cnpj(cnpj: str) -> str:
    return re.sub(r"\D", "", cnpj)


def _format_cnpj(cnpj: str) -> str:
    c = _clean_cnpj(cnpj)
    if len(c) != 14:
        return cnpj
    return f"{c[:2]}.{c[2:5]}.{c[5:8]}/{c[8:12]}-{c[12:]}"


@app.get("/api/cnpj/{cnpj}")
async def get_by_cnpj(cnpj: str):
    clean = _clean_cnpj(cnpj)
    if len(clean) != 14:
        raise HTTPException(status_code=400, detail="CNPJ inválido — informe 14 dígitos")

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(f"{_BRASILAPI}/{clean}")

    if resp.status_code == 404:
        raise HTTPException(status_code=404, detail="CNPJ não encontrado na Receita Federal")
    if resp.status_code == 429:
        raise HTTPException(status_code=429, detail="Limite de requisições atingido, tente novamente em instantes")
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Erro ao consultar a Receita Federal")

    d = resp.json()
    cnae_code = str(d.get("cnae_fiscal", ""))

    phone = d.get("ddd_telefone_1", "") or ""
    if phone:
        phone = phone.replace(" ", "")

    return {
        "cnpj": _format_cnpj(d.get("cnpj", clean)),
        "cnpj_raw": clean,
        "nome": d.get("razao_social", ""),
        "nome_fantasia": d.get("nome_fantasia", ""),
        "telefone": phone,
        "email": d.get("email", ""),
        "logradouro": d.get("logradouro", ""),
        "numero": d.get("numero", ""),
        "complemento": d.get("complemento", ""),
        "bairro": d.get("bairro", ""),
        "municipio": d.get("municipio", ""),
        "uf": d.get("uf", ""),
        "cep": d.get("cep", ""),
        "cnae": cnae_code,
        "cnae_descricao": d.get("cnae_fiscal_descricao", ""),
        "situacao": d.get("descricao_situacao_cadastral", ""),
        "data_abertura": d.get("data_inicio_atividade", ""),
        "natureza_juridica": d.get("natureza_juridica", ""),
        "porte": d.get("porte", ""),
        "capital_social": d.get("capital_social", 0),
        "qsa": d.get("qsa", []),
        "risco": analyze_risk(cnae_code),
    }


@app.get("/api/search")
async def search(
    q: Optional[str] = Query(None, description="Nome da empresa"),
    phone: Optional[str] = Query(None, description="Telefone"),
    state: Optional[str] = Query(None, description="UF (sigla)"),
    city: Optional[str] = Query(None, description="Município"),
    cnae: Optional[str] = Query(None, description="Código CNAE"),
    page: int = Query(1, ge=1),
):
    if not any([q, phone, state, city, cnae]):
        return {"results": [], "count": 0, "message": "Informe ao menos um critério de busca"}

    if not settings.brasilio_token:
        raise HTTPException(
            status_code=503,
            detail=(
                "Token da API Brasil.io não configurado. "
                "Crie uma conta gratuita em https://brasil.io/auth/tokens-api/ "
                "e defina BRASILIO_TOKEN no arquivo .env do backend."
            ),
        )

    params: dict = {"format": "json", "page": page}
    if q:
        params["search"] = q.upper()
    if state:
        params["uf"] = state.upper()
    if city:
        params["municipio"] = city.upper()
    if cnae:
        params["cnae_fiscal"] = cnae.replace("-", "").replace(".", "")

    headers = {"Authorization": f"Token {settings.brasilio_token}"}

    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(_BRASILIO, params=params, headers=headers)

    if resp.status_code == 401:
        raise HTTPException(status_code=401, detail="Token Brasil.io inválido ou expirado")
    if resp.status_code == 429:
        raise HTTPException(status_code=429, detail="Limite de requisições da Brasil.io atingido")
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Erro ao consultar Brasil.io")

    data = resp.json()
    results = []

    for company in data.get("results", []):
        company_phone = (company.get("telefone") or "").replace(" ", "")

        # Filter by phone if provided
        if phone:
            phone_digits = re.sub(r"\D", "", phone)
            comp_digits = re.sub(r"\D", "", company_phone)
            if phone_digits not in comp_digits:
                continue

        raw_cnpj = company.get("cnpj", "")
        cnae_code = str(company.get("cnae_fiscal") or "")

        results.append({
            "cnpj": _format_cnpj(raw_cnpj),
            "cnpj_raw": _clean_cnpj(raw_cnpj),
            "nome": company.get("razao_social", ""),
            "nome_fantasia": company.get("nome_fantasia", ""),
            "telefone": company_phone,
            "email": company.get("email", ""),
            "municipio": company.get("municipio", ""),
            "uf": company.get("uf", ""),
            "cnae": cnae_code,
            "cnae_descricao": company.get("cnae_fiscal_descricao", ""),
            "situacao": company.get("situacao_cadastral", ""),
            "risco": analyze_risk(cnae_code),
        })

    return {"results": results, "count": data.get("count", len(results))}


@app.get("/health")
async def health():
    return {"status": "ok", "brasilio_configured": bool(settings.brasilio_token)}
