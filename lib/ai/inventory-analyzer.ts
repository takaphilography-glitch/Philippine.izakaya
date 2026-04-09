// ============================================================
// Inventory Analyzer — AI Provider Interface
//
// Swap the implementation by changing the factory function.
// Current: Claude Vision (Anthropic)
// Future:  OpenAI Vision / on-device YOLO / camera vendor SDK
// ============================================================

export interface InventoryEstimateItem {
  detected_name: string
  estimated_quantity: number
  unit: string
  confidence: number // 0–1
}

export interface InventoryAnalysisResult {
  success: boolean
  estimates: InventoryEstimateItem[]
  model_used: string
  error?: string
}

export interface KnownProduct {
  name: string
  unit: string
}

// Provider interface — implement this to swap AI backends
export interface InventoryAnalyzerProvider {
  analyze(
    imageBase64: string,
    mimeType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
    knownProducts: KnownProduct[]
  ): Promise<InventoryAnalysisResult>
}

// ----------------------------------------------------------------
// Helpers shared between implementations
// ----------------------------------------------------------------

/** Strip markdown code fences and extract JSON array from raw text */
export function extractJsonArray(raw: string): unknown[] | null {
  const stripped = raw.replace(/```(?:json)?\s*/gi, '').replace(/```/g, '')
  const match = stripped.match(/\[[\s\S]*\]/)
  if (!match) return null
  try {
    const parsed = JSON.parse(match[0])
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Validate and coerce a raw item from AI response */
export function coerceEstimateItem(raw: unknown): InventoryEstimateItem | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>

  const detected_name = typeof obj.name === 'string' ? obj.name.trim() : null
  if (!detected_name) return null

  const qty = typeof obj.quantity === 'number'
    ? obj.quantity
    : typeof obj.quantity === 'string' ? parseFloat(obj.quantity) : null
  if (qty === null || isNaN(qty)) return null

  const unit = typeof obj.unit === 'string' ? obj.unit.trim() : '個'
  const confidence = typeof obj.confidence === 'number'
    ? Math.min(1, Math.max(0, obj.confidence))
    : 0.5

  return { detected_name, estimated_quantity: qty, unit, confidence }
}
