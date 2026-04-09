import { convertUnit, normalizeUnit } from '@/lib/utils/unit-conversion'
import type {
  InventoryBalance,
  OrderSuggestionRow,
  OrderSuggestionUrgency,
  StorageLocationType,
} from '@/lib/types'

// ----------------------------------------------------------------
// Estimated daily portions sold per menu item (demo/seed values)
// Production: replace with POS integration data
// Key = menu_item_id from cost-seed.sql
// ----------------------------------------------------------------
export const DEMO_DAILY_SALES: Record<string, number> = {
  '50000000-0000-0000-0000-000000000001': 20, // 牛丼
  '50000000-0000-0000-0000-000000000002': 25, // 鶏から揚げ定食
  '50000000-0000-0000-0000-000000000003': 15, // 豚の生姜焼き定食
  '50000000-0000-0000-0000-000000000004': 20, // 野菜炒め定食
  '50000000-0000-0000-0000-000000000005': 30, // ビールセット
  '50000000-0000-0000-0000-000000000006': 15, // 日本酒（1合）
  '50000000-0000-0000-0000-000000000007': 15, // 肉野菜炒め定食
  '50000000-0000-0000-0000-000000000008': 10, // 牛バラ炙り丼
}

// ----------------------------------------------------------------
// Forecast consumption over N days for one product
//
// Handles unit mismatch between menu_item_ingredients and
// inventory_balances via unit conversion.
// ----------------------------------------------------------------
export function calcForecastConsumption(
  productId: string,
  productUnit: string,
  menuIngredients: Array<{ menu_item_id: string; product_id: string; quantity: number; unit: string }>,
  dailySales: Record<string, number>,
  days = 2
): number {
  const relevant = menuIngredients.filter((i) => i.product_id === productId)
  const daily = relevant.reduce((sum, ing) => {
    const sales = dailySales[ing.menu_item_id] ?? 0
    const ingQty = Number(ing.quantity) * sales

    // Convert ingredient quantity to the inventory unit if different
    if (normalizeUnit(ing.unit) === normalizeUnit(productUnit)) {
      return sum + ingQty
    }
    const converted = convertUnit(ingQty, normalizeUnit(ing.unit), normalizeUnit(productUnit))
    return sum + (converted ?? ingQty) // fall back to raw if no conversion
  }, 0)
  return Math.round(daily * days * 1000) / 1000
}

// ----------------------------------------------------------------
// Urgency calculation
// critical: stockout within 1 day (or already out)
// high:     stockout within 2 days
// medium:   below safety stock
// low:      above safety stock
// ----------------------------------------------------------------
function calcUrgency(
  current: number,
  dailyConsumption: number,
  safety: number
): OrderSuggestionUrgency {
  if (current <= 0) return 'critical'
  if (dailyConsumption <= 0) {
    return current < safety ? 'medium' : 'low'
  }
  const daysLeft = current / dailyConsumption
  if (daysLeft <= 1) return 'critical'
  if (daysLeft <= 2) return 'high'
  if (current < safety) return 'medium'
  return 'low'
}

// ----------------------------------------------------------------
// Main recommendation calculation
// recommended = max(0, forecast_2days + safety - current - incoming)
// ----------------------------------------------------------------
export function calcOrderSuggestions(
  balances: InventoryBalance[],
  menuIngredients: Array<{ menu_item_id: string; product_id: string; quantity: number; unit: string }>,
  incomingByProduct: Map<string, { quantity: number; nextDeliveryDate: string | null }>,
  dailySales: Record<string, number>
): OrderSuggestionRow[] {
  return balances
    .map((balance) => {
      const current = Number(balance.quantity)
      const safety = Number(balance.safety_stock)
      const productUnit = balance.unit
      const incoming = incomingByProduct.get(balance.product_id)
      const incomingQty = incoming?.quantity ?? 0
      const nextDeliveryDate = incoming?.nextDeliveryDate ?? null

      const forecast = calcForecastConsumption(
        balance.product_id,
        productUnit,
        menuIngredients,
        dailySales,
        2
      )

      const dailyConsumption = forecast / 2
      const effectiveStock = current + incomingQty
      const raw = forecast + safety - effectiveStock
      const recommended = Math.max(0, Math.round(raw * 100) / 100)

      // Days of stock: how many days until stockout ignoring safety buffer
      const daysOfStock =
        dailyConsumption > 0
          ? Math.round((current / dailyConsumption) * 10) / 10
          : current > 0 ? 999 : 0

      const urgency = calcUrgency(current, dailyConsumption, safety)

      // Status: shortage if there's any gap even after incoming
      let status: OrderSuggestionRow['status'] = 'ok'
      if (recommended > 0 && raw > safety * 0.3) {
        status = 'shortage'
      } else if (current > safety * 3 && forecast < safety * 0.5) {
        status = 'excess'
      }

      return {
        product_id: balance.product_id,
        product_name: balance.product?.internal_name ?? '—',
        unit: productUnit,
        current_quantity: current,
        safety_stock: safety,
        forecast_consumption_2days: forecast,
        incoming_quantity: Math.round(incomingQty * 100) / 100,
        recommended_quantity: recommended,
        days_of_stock: daysOfStock,
        urgency,
        status,
        storage_location_name: balance.storage_location?.name ?? null,
        next_delivery_date: nextDeliveryDate,
        balance_confidence: balance.confidence ?? null,
        last_counted_at: balance.last_counted_at ?? balance.updated_at,
      }
    })
    .sort((a, b) => {
      // Sort by urgency first, then recommended quantity
      const urgencyOrder: Record<OrderSuggestionUrgency, number> = {
        critical: 0, high: 1, medium: 2, low: 3,
      }
      const diff = urgencyOrder[a.urgency] - urgencyOrder[b.urgency]
      return diff !== 0 ? diff : b.recommended_quantity - a.recommended_quantity
    })
}

// ----------------------------------------------------------------
// Product name matching for AI estimates
//
// 3-strategy fuzzy match against known product names.
// Returns matched product_id or null.
// ----------------------------------------------------------------
export function matchProductByName(
  detectedName: string,
  products: Array<{ id: string; internal_name: string; default_unit: string }>
): string | null {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/\s+/g, '')
      // strip common Japanese suffixes that differ between product names and AI names
      .replace(/[肉魚野菜類用製品]/g, '')
      .replace(/[（(）)【】「」]/g, '')

  const detectedNorm = normalize(detectedName)

  // Strategy 1: exact normalized match
  for (const p of products) {
    if (normalize(p.internal_name) === detectedNorm) return p.id
  }

  // Strategy 2: one fully contains the other
  for (const p of products) {
    const norm = normalize(p.internal_name)
    if (detectedNorm.includes(norm) || norm.includes(detectedNorm)) return p.id
  }

  // Strategy 3: token overlap (≥2 shared tokens of length ≥2)
  const detectedTokens = detectedName.match(/[\u3040-\u30FF\u4E00-\u9FFF]{2,}|[a-zA-Z]{2,}/g) ?? []
  if (detectedTokens.length === 0) return null

  let bestId: string | null = null
  let bestScore = 0

  for (const p of products) {
    const productTokens = p.internal_name.match(/[\u3040-\u30FF\u4E00-\u9FFF]{2,}|[a-zA-Z]{2,}/g) ?? []
    if (productTokens.length === 0) continue

    const shared = detectedTokens.filter((t) =>
      productTokens.some((pt) => pt.includes(t) || t.includes(pt))
    )
    const score = shared.length / Math.max(detectedTokens.length, productTokens.length)
    if (score > bestScore) {
      bestScore = score
      bestId = p.id
    }
  }

  return bestScore >= 0.4 ? bestId : null
}

// ----------------------------------------------------------------
// UI helpers
// ----------------------------------------------------------------
export const STORAGE_TYPE_CONFIG: Record<
  StorageLocationType,
  { label: string; colorClass: string; bgClass: string; borderClass: string }
> = {
  refrigerator: {
    label: '冷蔵庫',
    colorClass: 'text-blue-400',
    bgClass: 'bg-blue-500/10',
    borderClass: 'border-blue-500/20',
  },
  freezer: {
    label: '冷凍庫',
    colorClass: 'text-indigo-400',
    bgClass: 'bg-indigo-500/10',
    borderClass: 'border-indigo-500/20',
  },
  shelf: {
    label: '棚',
    colorClass: 'text-amber-400',
    bgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/20',
  },
  dry_storage: {
    label: '乾物・調味料',
    colorClass: 'text-green-400',
    bgClass: 'bg-green-500/10',
    borderClass: 'border-green-500/20',
  },
}

export function getStorageTypeConfig(type: string) {
  return STORAGE_TYPE_CONFIG[type as StorageLocationType] ?? STORAGE_TYPE_CONFIG.shelf
}

export const SNAPSHOT_STATUS_CONFIG = {
  pending:   { label: '未解析',  colorClass: 'text-muted-foreground', bgClass: 'bg-secondary' },
  analyzed:  { label: '未確定',  colorClass: 'text-yellow-400',       bgClass: 'bg-yellow-500/15' },
  confirmed: { label: '確定済',  colorClass: 'text-green-400',        bgClass: 'bg-green-500/15' },
}

export const URGENCY_CONFIG: Record<
  string,
  { label: string; colorClass: string; bgClass: string; dotClass: string }
> = {
  critical: { label: '緊急',   colorClass: 'text-red-400',    bgClass: 'bg-red-500/15',    dotClass: 'bg-red-400' },
  high:     { label: '要発注', colorClass: 'text-orange-400', bgClass: 'bg-orange-500/15', dotClass: 'bg-orange-400' },
  medium:   { label: '要確認', colorClass: 'text-yellow-400', bgClass: 'bg-yellow-500/15', dotClass: 'bg-yellow-400' },
  low:      { label: '適正',   colorClass: 'text-green-400',  bgClass: 'bg-green-500/15',  dotClass: 'bg-green-400' },
}
