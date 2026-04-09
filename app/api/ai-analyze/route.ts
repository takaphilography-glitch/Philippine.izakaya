import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import type { AiSuggestionItem } from '@/lib/types'

export const runtime = 'nodejs'

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------

/** Extract JSON array from raw text — handles markdown code blocks */
function extractJsonArray(raw: string): string | null {
  // Strip markdown code fences if present
  const stripped = raw.replace(/```(?:json)?\s*/gi, '').replace(/```/g, '')
  const match = stripped.match(/\[[\s\S]*\]/)
  return match ? match[0] : null
}

/** Validate and coerce a single suggestion item */
function coerceItem(item: unknown): AiSuggestionItem | null {
  if (!item || typeof item !== 'object') return null
  const obj = item as Record<string, unknown>

  const name = typeof obj.name === 'string' ? obj.name.trim() : null
  if (!name) return null

  const quantity = typeof obj.quantity === 'number'
    ? obj.quantity
    : typeof obj.quantity === 'string'
      ? parseFloat(obj.quantity)
      : null
  if (quantity === null || isNaN(quantity)) return null

  const unit = typeof obj.unit === 'string' ? obj.unit.trim() : undefined
  const confidence = typeof obj.confidence === 'number'
    ? Math.min(1, Math.max(0, obj.confidence))
    : 0.5

  return { name, quantity, unit, confidence }
}

/** Map Anthropic SDK error to a user-friendly Japanese message */
function anthropicErrorMessage(err: unknown): { message: string; status: number } {
  if (err instanceof Anthropic.AuthenticationError) {
    return { message: 'APIキーが無効です。.env.local の ANTHROPIC_API_KEY を確認してください', status: 401 }
  }
  if (err instanceof Anthropic.RateLimitError) {
    return { message: 'APIレート制限に達しました。しばらく待ってから再試行してください', status: 429 }
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return { message: 'Anthropic APIへの接続に失敗しました', status: 503 }
  }
  if (err instanceof Anthropic.APIError) {
    return { message: `Anthropic API エラー: ${err.message}`, status: err.status ?? 500 }
  }
  const message = err instanceof Error ? err.message : '不明なエラーが発生しました'
  return { message, status: 500 }
}

// ----------------------------------------------------------------
// Route handler
// ----------------------------------------------------------------

export async function POST(req: NextRequest) {
  try {
    const { delivery_id, photo_id, storage_path, order_items } = await req.json() as {
      delivery_id: string
      photo_id?: string
      storage_path: string
      order_items?: { name: string; unit: string }[]
    }

    if (!delivery_id || !storage_path) {
      return NextResponse.json({ success: false, error: 'delivery_id と storage_path は必須です' }, { status: 400 })
    }

    // --- API Key check ---
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey || apiKey === 'your_anthropic_api_key_here') {
      return NextResponse.json(
        { success: false, error: 'ANTHROPIC_API_KEY が設定されていません。.env.local を確認してください' },
        { status: 503 }
      )
    }

    // --- Fetch image from Supabase Storage ---
    const supabase = await createClient()
    const { data: fileData, error: downloadErr } = await supabase.storage
      .from('delivery-photos')
      .download(storage_path)

    if (downloadErr || !fileData) {
      return NextResponse.json(
        { success: false, error: `写真の取得に失敗しました: ${downloadErr?.message ?? 'unknown'}` },
        { status: 500 }
      )
    }

    // --- Convert to base64 ---
    const arrayBuffer = await fileData.arrayBuffer()
    const base64 = Buffer.from(arrayBuffer).toString('base64')
    const rawMime = fileData.type || 'image/jpeg'
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    const mimeType = allowedMimes.includes(rawMime) ? rawMime : 'image/jpeg'

    // --- Build prompt with order items context ---
    const itemContext = order_items && order_items.length > 0
      ? `\n\n【この納品に含まれる発注アイテム一覧（参考）】\n${order_items.map(i => `- ${i.name}（単位: ${i.unit}）`).join('\n')}\n\n上記のアイテム名と合わせて商品名を記載してください。写真に写っていても発注リストにない商品も記載してください。`
      : ''

    const prompt = `この写真は飲食店への納品物の写真です。
写真に写っている食材・商品を識別し、それぞれの商品名と数量を推定してください。${itemContext}

以下のJSON配列のみで回答してください（前後に説明文は不要）:
[
  {
    "name": "商品名",
    "quantity": 数値,
    "unit": "単位（kg/g/本/袋/箱/個/束など）",
    "confidence": 信頼度(0.0〜1.0)
  }
]

注意:
- 商品名は日本語で、できるだけ発注アイテム一覧の表記に合わせる
- 数量が明確でない場合は推定値を入れ confidence を低く設定（0.3〜0.5）
- 商品が全く判別できない場合は空配列 [] を返す
- 複数商品が見える場合はすべてリストアップ`

    // --- Call Claude Vision ---
    const client = new Anthropic({ apiKey })
    const model = 'claude-opus-4-6'

    let message: Anthropic.Message
    try {
      message = await client.messages.create({
        model,
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
                  data: base64,
                },
              },
              { type: 'text', text: prompt },
            ],
          },
        ],
      })
    } catch (apiErr) {
      const { message: errMsg, status } = anthropicErrorMessage(apiErr)
      return NextResponse.json({ success: false, error: errMsg }, { status })
    }

    // --- Parse response ---
    const rawText = message.content[0].type === 'text' ? message.content[0].text : ''
    const jsonString = extractJsonArray(rawText)

    if (!jsonString) {
      // Claude returned something but no parseable JSON array
      return NextResponse.json(
        {
          success: false,
          error: '写真から商品を識別できませんでした。より鮮明な写真を使用してください',
          raw: rawText.slice(0, 200),
        },
        { status: 422 }
      )
    }

    let parsed: unknown[]
    try {
      parsed = JSON.parse(jsonString)
      if (!Array.isArray(parsed)) throw new Error('not an array')
    } catch {
      return NextResponse.json(
        { success: false, error: 'AI応答のJSON解析に失敗しました', raw: rawText.slice(0, 200) },
        { status: 422 }
      )
    }

    // Validate / coerce each item — drop malformed entries
    const suggestions: AiSuggestionItem[] = parsed
      .map(coerceItem)
      .filter((item): item is AiSuggestionItem => item !== null)

    // Save result (even if suggestions is empty — records the attempt)
    await supabase.from('ai_suggestions').insert({
      delivery_id,
      photo_id: photo_id ?? null,
      suggestion_json: suggestions,
      model_used: model,
    })

    if (suggestions.length === 0) {
      return NextResponse.json(
        { success: false, error: '写真から商品データを取得できませんでした' },
        { status: 422 }
      )
    }

    return NextResponse.json({ success: true, suggestions, model_used: model })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '不明なエラーが発生しました'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
