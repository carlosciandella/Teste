import { useCallback, useRef, useState } from 'react'

const CHUNK_MS = 7000

export function useMeetingRecorder(language) {
  const [isRecording, setIsRecording] = useState(false)
  const [chunks, setChunks] = useState([])
  const [error, setError] = useState(null)
  const [warning, setWarning] = useState(null)
  const [elapsed, setElapsed] = useState(0)

  const audioContextRef = useRef(null)
  const micStreamRef = useRef(null)
  const displayStreamRef = useRef(null)
  const recorderRef = useRef(null)
  const stopRequestedRef = useRef(false)
  const chunkIndexRef = useRef(0)
  const timerRef = useRef(null)

  const uploadChunk = useCallback(
    async (blob, index) => {
      const form = new FormData()
      form.append('audio', blob, `chunk-${index}.webm`)
      form.append('language', language)
      try {
        const res = await fetch('/api/transcribe', { method: 'POST', body: form })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.detail || 'Falha na transcrição')
        }
        const data = await res.json()
        setChunks((prev) =>
          prev.map((c) => (c.index === index ? { ...c, text: data.text, status: 'done' } : c)),
        )
      } catch {
        setChunks((prev) =>
          prev.map((c) => (c.index === index ? { ...c, status: 'error' } : c)),
        )
      }
    },
    [language],
  )

  const recordSegment = useCallback(
    (mixedStream) => {
      if (stopRequestedRef.current) return
      const index = chunkIndexRef.current++
      setChunks((prev) => [...prev, { index, text: '', status: 'pending' }])

      const recorder = new MediaRecorder(mixedStream, { mimeType: 'audio/webm;codecs=opus' })
      const localChunks = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) localChunks.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(localChunks, { type: 'audio/webm' })
        if (blob.size > 1000) {
          uploadChunk(blob, index)
        } else {
          setChunks((prev) => prev.filter((c) => c.index !== index))
        }
        if (!stopRequestedRef.current) recordSegment(mixedStream)
      }
      recorder.start()
      recorderRef.current = recorder
      setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop()
      }, CHUNK_MS)
    },
    [uploadChunk],
  )

  const start = useCallback(async () => {
    setError(null)
    setWarning(null)
    setChunks([])
    chunkIndexRef.current = 0
    stopRequestedRef.current = false

    let micStream
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError('Não foi possível acessar o microfone. Verifique as permissões do navegador.')
      return
    }

    let displayStream = null
    try {
      displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
    } catch {
      setWarning(
        'Áudio do sistema não capturado (permissão negada ou não suportado). Transcrevendo apenas o microfone.',
      )
    }

    micStreamRef.current = micStream
    displayStreamRef.current = displayStream

    const audioContext = new AudioContext()
    audioContextRef.current = audioContext
    const destination = audioContext.createMediaStreamDestination()

    audioContext.createMediaStreamSource(micStream).connect(destination)

    if (displayStream) {
      const audioTracks = displayStream.getAudioTracks()
      if (audioTracks.length > 0) {
        const sysAudioOnly = new MediaStream(audioTracks)
        audioContext.createMediaStreamSource(sysAudioOnly).connect(destination)
      } else {
        setWarning('A aba/tela compartilhada não tem áudio. Transcrevendo apenas o microfone.')
      }
      displayStream.getVideoTracks().forEach((t) => t.stop())
    }

    setIsRecording(true)
    recordSegment(destination.stream)

    let seconds = 0
    setElapsed(0)
    timerRef.current = setInterval(() => {
      seconds += 1
      setElapsed(seconds)
    }, 1000)
  }, [recordSegment])

  const stop = useCallback(() => {
    stopRequestedRef.current = true
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
    displayStreamRef.current?.getTracks().forEach((t) => t.stop())
    audioContextRef.current?.close()
    clearInterval(timerRef.current)
    setIsRecording(false)
  }, [])

  const fullTranscript = chunks
    .filter((c) => c.status === 'done' && c.text.trim())
    .sort((a, b) => a.index - b.index)
    .map((c) => c.text.trim())
    .join(' ')

  return { isRecording, chunks, error, warning, elapsed, start, stop, fullTranscript }
}
