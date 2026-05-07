import asyncio
import re
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from risk_analysis import analyze_risk

app = FastAPI(title="Company Search API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_BRASILAPI = "https://brasilapi.com.br/api/cnpj/v1"
_RECEITAWS = "https://www.receitaws.com.br/v1/cnpj"


def _clean_cnpj(cnpj: str) -> str:
    return re.sub(r"\D", "", cnpj)


def _format_cnpj(cnpj: str) -> str:
    c = _clean_cnpj(cnpj)
    if len(c) != 14:
        return cnpj
    return f"{c[:2]}.{c[2:5]}.{c[5:8]}/{c[8:12]}-{c[12:]}"


def _parse_company(d: dict, source: str = "brasilapi") -> dict:
    if source == "brasilapi":
        cnae_code = str(d.get("cnae_fiscal", ""))
        phone = (d.get("ddd_telefone_1") or "").replace(" ", "")
        return {
            "cnpj": _format_cnpj(d.get("cnpj", "")),
            "cnpj_raw": _clean_cnpj(d.get("cnpj", "")),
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
    else:  # receitaws
        cnae_code = str(d.get("cnae_fiscal", {}).get("codigo", "") if isinstance(d.get("cnae_fiscal"), dict) else d.get("cnae_fiscal", ""))
        phone = (d.get("telefone") or "").split("/")[0].strip().replace(" ", "").replace("-", "")
        activities = d.get("atividade_principal", [{}])
        cnae_desc = activities[0].get("text", "") if activities else ""
        qsa = [
            {"nome_socio": s.get("nome", ""), "qualificacao_socio": s.get("qual", "")}
            for s in d.get("qsa", [])
        ]
        raw = _clean_cnpj(d.get("cnpj", ""))
        return {
            "cnpj": _format_cnpj(raw),
            "cnpj_raw": raw,
            "nome": d.get("nome", ""),
            "nome_fantasia": d.get("fantasia", ""),
            "telefone": phone,
            "email": d.get("email", ""),
            "logradouro": d.get("logradouro", ""),
            "numero": d.get("numero", ""),
            "complemento": d.get("complemento", ""),
            "bairro": d.get("bairro", ""),
            "municipio": d.get("municipio", ""),
            "uf": d.get("uf", ""),
            "cep": (d.get("cep") or "").replace(".", "").replace("-", ""),
            "cnae": cnae_code,
            "cnae_descricao": cnae_desc,
            "situacao": d.get("situacao", ""),
            "data_abertura": d.get("abertura", ""),
            "natureza_juridica": d.get("natureza_juridica", ""),
            "porte": d.get("porte", ""),
            "capital_social": 0,
            "qsa": qsa,
            "risco": analyze_risk(cnae_code),
        }


async def _fetch_cnpj(client: httpx.AsyncClient, cnpj: str) -> dict:
    clean = _clean_cnpj(cnpj)

    # Try BrasilAPI first
    try:
        resp = await client.get(f"{_BRASILAPI}/{clean}", timeout=12)
        if resp.status_code == 200:
            return _parse_company(resp.json(), "brasilapi")
        if resp.status_code == 404:
            return {"cnpj_raw": clean, "erro": "CNPJ não encontrado"}
    except httpx.TimeoutException:
        pass

    # Fallback: ReceitaWS
    try:
        resp = await client.get(f"{_RECEITAWS}/{clean}", timeout=12)
        if resp.status_code == 200:
            data = resp.json()
            if data.get("status") == "ERROR":
                return {"cnpj_raw": clean, "erro": data.get("message", "CNPJ não encontrado")}
            return _parse_company(data, "receitaws")
    except httpx.TimeoutException:
        pass

    return {"cnpj_raw": clean, "erro": "Serviço temporariamente indisponível, tente novamente"}


@app.get("/api/cnpj/{cnpj}")
async def get_by_cnpj(cnpj: str):
    clean = _clean_cnpj(cnpj)
    if len(clean) != 14:
        raise HTTPException(status_code=400, detail="CNPJ inválido — informe 14 dígitos")

    async with httpx.AsyncClient() as client:
        result = await _fetch_cnpj(client, clean)

    if "erro" in result:
        raise HTTPException(status_code=404, detail=result["erro"])
    return result


class BatchRequest(BaseModel):
    cnpjs: list[str]


@app.post("/api/batch")
async def batch_lookup(body: BatchRequest):
    # Deduplicate and validate
    cleaned = []
    seen = set()
    errors = []

    for raw in body.cnpjs:
        c = _clean_cnpj(raw)
        if len(c) != 14:
            errors.append({"input": raw, "erro": "CNPJ inválido"})
            continue
        if c not in seen:
            seen.add(c)
            cleaned.append(c)

    if not cleaned:
        return {"results": [], "errors": errors}

    # Limit to 20 per request to be kind to free APIs
    if len(cleaned) > 20:
        errors.append({"input": "—", "erro": f"{len(cleaned) - 20} CNPJs ignorados (limite de 20 por lote)"})
        cleaned = cleaned[:20]

    async with httpx.AsyncClient() as client:
        # Stagger requests slightly to avoid rate limiting
        tasks = []
        for i, cnpj in enumerate(cleaned):
            if i > 0:
                await asyncio.sleep(0.3)
            tasks.append(_fetch_cnpj(client, cnpj))

        raw_results = await asyncio.gather(*tasks)

    results = []
    for r in raw_results:
        if "erro" in r:
            errors.append({"input": _format_cnpj(r.get("cnpj_raw", "")), "erro": r["erro"]})
        else:
            results.append(r)

    return {"results": results, "errors": errors}


@app.get("/health")
async def health():
    return {"status": "ok", "sources": ["brasilapi", "receitaws"]}
