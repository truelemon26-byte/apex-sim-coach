// Optional conversational layer: any OpenAI-compatible /chat/completions endpoint with the user's own key.
import type { Settings } from '../shared/types'

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

export async function chat(settings: Settings, messages: ChatMessage[]): Promise<string> {
  const { baseUrl, apiKey, model } = settings.llm
  if (!apiKey) throw new Error('No API key set. Add one in Settings → AI Coach.')
  const url = baseUrl.replace(/\/+$/, '') + '/chat/completions'
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 700 })
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 200)}`)
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  return json.choices?.[0]?.message?.content?.trim() ?? '(empty response)'
}
