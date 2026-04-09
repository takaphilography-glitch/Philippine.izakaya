import type {
  MenuItem,
  MenuItemIngredient,
  IngredientPrice,
  MenuCostResult,
  MenuCostIngredientRow,
  PriceChangeRow,
  CostRateLevel,
} from '@/lib/types'

// ----------------------------------------------------------------
// Thresholds (F&B industry standard)
// ----------------------------------------------------------------
export const COST_RATE_THRESHOLDS = {
  warning: 30, // >= 30%: yellow
  danger: 40,  // >= 40%: red
} as const

export function getCostRateLevel(rate: number): CostRateLevel {
  if (rate >= COST_RATE_THRESHOLDS.danger) return 'danger'
  if (rate >= COST_RATE_THRESHOLDS.warning) return 'warning'
  return 'good'
}

// ----------------------------------------------------------------
// Core calculations
// ----------------------------------------------------------------
export function calcMenuCost(rows: { quantity: number; unit_cost: number }[]): number {
  return rows.reduce((sum, r) => sum + r.quantity * r.unit_cost, 0)
}

export function calcCostRate(cost: number, salePrice: number): number {
  if (salePrice <= 0) return 0
  return (cost / salePrice) * 100
}

export function calcProfit(salePrice: number, cost: number): number {
  return salePrice - cost
}

export function calcPriceChangeRate(current: number, previous: number): number {
  if (previous <= 0) return 0
  return ((current - previous) / previous) * 100
}

// ----------------------------------------------------------------
// Build latest price map: product_id → unit_cost
// Prices must be sorted by effective_date DESC (newest first)
// ----------------------------------------------------------------
export function buildLatestPriceMap(prices: IngredientPrice[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const p of prices) {
    if (!map.has(p.product_id)) {
      map.set(p.product_id, Number(p.unit_cost))
    }
  }
  return map
}

// ----------------------------------------------------------------
// Compute cost results for all menus
// ----------------------------------------------------------------
type MenuWithIngredients = MenuItem & {
  ingredients: (MenuItemIngredient & { product?: { internal_name: string } | null })[]
}

export function computeMenuCosts(
  menus: MenuWithIngredients[],
  latestPriceMap: Map<string, number>
): MenuCostResult[] {
  return menus.map((menu) => {
    const ingredientRows: MenuCostIngredientRow[] = (menu.ingredients ?? []).map((ing) => {
      const unitCost = latestPriceMap.get(ing.product_id) ?? 0
      return {
        product_id: ing.product_id,
        product_name: ing.product?.internal_name ?? '—',
        quantity: Number(ing.quantity),
        unit: ing.unit,
        unit_cost: unitCost,
        subtotal: Number(ing.quantity) * unitCost,
        has_price: latestPriceMap.has(ing.product_id),
      }
    })

    const totalCost = calcMenuCost(ingredientRows)
    const salePrice = Number(menu.sale_price)
    return {
      menu_item_id: menu.id,
      name: menu.name,
      category: menu.category,
      sale_price: salePrice,
      total_cost: totalCost,
      cost_rate: calcCostRate(totalCost, salePrice),
      profit: calcProfit(salePrice, totalCost),
      is_active: menu.is_active,
      ingredients: ingredientRows,
    }
  })
}

// ----------------------------------------------------------------
// Build rising ingredients (vs previous price)
// Prices must be sorted by product_id + effective_date DESC
// ----------------------------------------------------------------
export function buildPriceChanges(prices: IngredientPrice[]): PriceChangeRow[] {
  // Group by product_id, keep order (newest first already)
  const byProduct = new Map<string, IngredientPrice[]>()
  for (const p of prices) {
    if (!byProduct.has(p.product_id)) byProduct.set(p.product_id, [])
    byProduct.get(p.product_id)!.push(p)
  }

  const rows: PriceChangeRow[] = []
  Array.from(byProduct.values()).forEach((history) => {
    const latest = history[0]
    const prev = history[1]
    if (!latest || !prev) return
    rows.push({
      product_id: latest.product_id,
      product_name: latest.product?.internal_name ?? '—',
      current_cost: Number(latest.unit_cost),
      prev_cost: Number(prev.unit_cost),
      change_rate: calcPriceChangeRate(Number(latest.unit_cost), Number(prev.unit_cost)),
      unit: latest.unit,
    })
  })

  // Sort by change rate descending
  return rows.sort((a, b) => b.change_rate - a.change_rate)
}

// ----------------------------------------------------------------
// Menu category labels
// ----------------------------------------------------------------
export const MENU_CATEGORIES: { value: string; label: string }[] = [
  { value: 'rice', label: 'ご飯もの' },
  { value: 'set', label: '定食' },
  { value: 'side', label: '単品・おつまみ' },
  { value: 'drink', label: 'ドリンク' },
  { value: 'other', label: 'その他' },
]

export function menuCategoryLabel(value: string): string {
  return MENU_CATEGORIES.find((c) => c.value === value)?.label ?? value
}

// ----------------------------------------------------------------
// Izakaya sample page — cost calculation utilities
//
// Thresholds differ from the main dashboard (F&B specific rules):
//   < 28%: 健全 (healthy)
//   28–34%: 注意 (caution)
//   >= 35%: 危険 (danger)
// ----------------------------------------------------------------
export const IZAKAYA_COST_THRESHOLDS = {
  ok: 28,      // below this → 健全
  caution: 35, // below this → 注意; at or above → 危険
} as const

export type IzakayaCostStatus = '健全' | '注意' | '危険'

export function getIzakayaStatus(costRate: number): IzakayaCostStatus {
  if (costRate < IZAKAYA_COST_THRESHOLDS.ok) return '健全'
  if (costRate < IZAKAYA_COST_THRESHOLDS.caution) return '注意'
  return '危険'
}

/**
 * Calculate total dish cost from ingredient rows.
 * Each row: quantity (in product's default unit) × unit_cost (PHP per unit)
 */
export function calculateDishCost(
  ingredients: Array<{ quantity: number; unit_cost: number }>
): number {
  const raw = ingredients.reduce((sum, r) => sum + r.quantity * r.unit_cost, 0)
  return Math.round(raw * 100) / 100
}

/**
 * Calculate food cost ratio as a percentage (0–100).
 * Returns 0 if salePrice is zero or negative.
 */
export function calculateFoodCostRatio(cost: number, salePrice: number): number {
  if (salePrice <= 0) return 0
  return Math.round((cost / salePrice) * 10000) / 100
}
