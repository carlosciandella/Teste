import os

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="Meeting Transcriber API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _client() -> OpenAI:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY não configurada no backend")
    return OpenAI(api_key=api_key)


@app.post("/api/transcribe")
async def transcribe(audio: UploadFile = File(...), language: str = Form("pt")):
    client = _client()
    data = await audio.read()
    if not data:
        raise HTTPException(status_code=400, detail="Áudio vazio")

    try:
        result = client.audio.transcriptions.create(
            model="whisper-1",
            file=(audio.filename or "chunk.webm", data, audio.content_type or "audio/webm"),
            language=language if language in ("pt", "en") else None,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Falha ao transcrever: {exc}") from exc

    return {"text": result.text}


class SummarizeRequest(BaseModel):
    transcript: str
    language: str = "pt"


@app.post("/api/summarize")
async def summarize(body: SummarizeRequest):
    if not body.transcript.strip():
        raise HTTPException(status_code=400, detail="Transcrição vazia")

    client = _client()
    lang_name = "português" if body.language == "pt" else "English"
    prompt = (
        f"Você recebeu a transcrição bruta de uma reunião. Escreva em {lang_name} um resumo "
        "estruturado com:\n"
        "1. Resumo geral (poucas frases)\n"
        "2. Principais decisões\n"
        "3. Itens de ação (com responsável, se mencionado)\n\n"
        f"Transcrição:\n{body.transcript}"
    )

    try:
        completion = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Falha ao gerar resumo: {exc}") from exc

    return {"summary": completion.choices[0].message.content}


@app.get("/health")
async def health():
    return {"status": "ok", "openai_configured": bool(os.environ.get("OPENAI_API_KEY"))}
