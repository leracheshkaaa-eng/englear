// EngLean speech recognition for the speaking practice: the browser sends a short 16 kHz mono WAV,
// Google Cloud Speech-to-Text returns the English text. Much better with learners' accents than the
// browser's own recognition, which the site still uses when this is not configured (503).
//
// Secret: GOOGLE_TTS_API_KEY — the same Google Cloud API key as the voice; the key must allow both the
// Text-to-Speech API and the Cloud Speech-to-Text API.
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_BYTES = 1_200_000 // about 35 seconds of 16 kHz mono PCM

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function base64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  try {
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: auth } = await userClient.auth.getUser()
    if (!auth.user) return json({ error: 'sign_in_required' }, 401)

    const apiKey = Deno.env.get('GOOGLE_TTS_API_KEY')
    if (!apiKey) return json({ error: 'stt_not_configured' }, 503)

    // Lean's last line: the answer usually reuses its words, so they are given to Google as hints
    const hint = (new URL(req.url).searchParams.get('hint') ?? '').slice(0, 400)
    const phrases = [...new Set([
      ...hint.split(/[.,!?;:…]+/).map((p) => p.trim()).filter((p) => p.length > 2 && p.length <= 100),
      ...(hint.toLowerCase().match(/[a-z']{4,}/g) ?? []),
    ])].slice(0, 50)

    const audio = new Uint8Array(await req.arrayBuffer())
    if (audio.length < 1000 || audio.length > MAX_BYTES) return json({ error: 'bad_audio' }, 400)

    const res = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: {
          encoding: 'LINEAR16',
          sampleRateHertz: 16000,
          languageCode: 'en-US',
          model: 'latest_long',
          enableAutomaticPunctuation: true,
          ...(phrases.length ? { speechContexts: [{ phrases, boost: 6 }] } : {}),
        },
        audio: { content: base64(audio) },
      }),
    })
    if (!res.ok) {
      console.error('google stt failed', res.status, await res.text())
      return json({ error: 'stt_failed' }, 502)
    }
    const data = await res.json()
    const text = (data.results ?? []).map((r: { alternatives?: { transcript?: string }[] }) => r.alternatives?.[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim()
    return json({ text })
  } catch (e) {
    console.error('stt error', e)
    return json({ error: 'stt_failed' }, 500)
  }
})
