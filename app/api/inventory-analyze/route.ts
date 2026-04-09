import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import {
  extractJsonArray,
  coerceEstimateItem,
  type InventoryEstimateItem,
} from '@/lib/ai/inventory-analyzer'
import { matchProductByName } from '@/lib/utils/inventory'
import { normalizeUnit } from '@/lib/utils/unit-conversion'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { snapshot_id, storage_path, known_products } = await req.json() as {
      snapshot_id: string
      storage_path: string
      known_products?: Array<{ name: string; unit: string }>
    }

    if (!snapshot_id || !storage_path) {
      return NextResponse.json({ success: false, error: '必須パラメータが不足しています' }, { status: 400 })
    }

    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey || apiKey === 'your_anthropic_api_key_here') {
      return NextResponse.json(
        { success: false, error: 'ANTHROPIC_API_KEY が設定されていません' },
        { status: 503 }
      )
    }

    // Fetch image from Supabase Storage
    const supabase = await createClient()
    const { data: fileData, error: dlErr } = await supabase.storage
      .from('delivery-photos') // reuse same bucket; or create inventory-photos bucket
      .download(storage_path)

    if (dlErr || !fileData) {
      return NextResponse.json(
        { success: false, error: `画像の取得に失敗しました: ${dlErr?.message ?? 'unknown'}` },
        { status: 500 }
      )
    }

    const arrayBuffer = await fileData.arrayBuffer()
    const base64 = Buffer.from(arrayBuffer).toString('base64')
    const rawMime = fileData.type || 'image/jpeg'
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    const mimeType = allowed.includes(rawMime) ? rawMime : 'image/jpeg'

    // Build prompt with known products context
    const productContext = (known_products ?? []).length > 0
      ? `\n\n【この保管場所に入っているはずの商品リスト（参考）】\n${(known_products ?? []).map((p) => `- ${p.name}（単位: ${p.unit}）`).join('\n')}\nリストにない商品が写っている場合もリストアップしてください。`
      : ''

    const prompt = `この写真は飲食店の保管場所（冷蔵庫・棚）の在庫状況です。${productContext}

写真に写っている食材・商品を識別し、それぞれの残量を推定してください。

以下のJSON配列のみで回答してください（説明文不要）:
[
  {
    "name": "商品名（日本語）",
    "quantity": 数値,
    "unit": "単位（kg/g/個/本/袋/L/mLなど）",
    "confidence": 信頼度(0.0〜1.0)
  }
]

注意:
- 残量が明確でない場合は推定値を入れ confidence を低く設定（0.3〜0.5）
- 複数商品が見える場合はすべてリストアップ
- 商品が全く判別できない場合は空配列 [] を返す`

    // Call Claude Vision
    const client = new Anthropic({ apiKey })
    const model = 'claude-opus-4-6'

    let message: Anthropic.Message
    try {
      message = await client.messages.create({
        model,
        max_tokens: 1024,
        messages: [{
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
        }],
      })
    } catch (apiErr) {
      if (apiErr instanceof Anthropic.AuthenticationError) {
        return NextResponse.json({ success: false, error: 'APIキーが無効です' }, { status: 401 })
      }
      if (apiErr instanceof Anthropic.RateLimitError) {
        return NextResponse.json({ success: false, error: 'レート制限に達しました' }, { status: 429 })
      }
      const msg = apiErr instanceof Error ? apiErr.message : '不明なエラー'
      return NextResponse.json({ success: false, error: msg }, { status: 500 })
    }

    const rawText = message.content[0].type === 'text' ? message.content[0].text : ''
    const parsed = extractJsonArray(rawText)
    if (!parsed) {
      return NextResponse.json(
        { success: false, error: '商品を識別できませんでした。より鮮明な写真を使用してください' },
        { status: 422 }
      )
    }

    const estimates: InventoryEstimateItem[] = parsed
      .map(coerceEstimateItem)
      .filter((e): e is InventoryEstimateItem => e !== null)

    if (estimates.length === 0) {
      return NextResponse.json({ success: false, error: '有効な商品データが取得できませんでした' }, { status: 422 })
    }

    // Fetch all store products for server-side matching
    const { data: allProducts } = await supabase
      .from('products')
      .select('id, internal_name, default_unit')

    const productList = allProducts ?? []

    // Save estimates to DB — with server-side product matching
    const estimateRows = estimates.map((e) => {
      const matchedProductId = matchProductByName(e.detected_name, productList)
      const matchedProduct = matchedProductId
        ? productList.find((p) => p.id === matchedProductId)
        : null

      // Normalize unit to match product's default_unit if possible
      const unitNorm = normalizeUnit(e.unit)
      const productUnit = matchedProduct ? normalizeUnit(matchedProduct.default_unit) : unitNorm

      return {
        snapshot_id,
        detected_name: e.detected_name,
        estimated_quantity: e.estimated_quantity,
        unit: unitNorm !== productUnit ? e.unit : productUnit, // preserve original if different
        confidence: e.confidence,
        matched_product_id: matchedProductId,
      }
    })

    const { error: insertErr } = await supabase
      .from('inventory_estimates')
      .insert(estimateRows)

    if (insertErr) {
      return NextResponse.json({ success: false, error: `DB保存失敗: ${insertErr.message}` }, { status: 500 })
    }

    // Update snapshot status to 'analyzed'
    await supabase
      .from('inventory_snapshots')
      .update({ status: 'analyzed', analyzed_at: new Date().toISOString() })
      .eq('id', snapshot_id)

    return NextResponse.json({ success: true, estimates, model_used: model })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '不明なエラー'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
