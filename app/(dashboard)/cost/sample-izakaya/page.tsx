export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import {
  buildLatestPriceMap,
  calculateDishCost,
  calculateFoodCostRatio,
  getIzakayaStatus,
} from '@/lib/utils/cost'
import { SampleIzakayaContent } from './SampleIzakayaContent'
import type { IzakayaDishRow } from './SampleIzakayaContent'

export default async function SampleIzakayaPage() {
  const supabase = await createClient()

  const [{ data: prices }, { data: menus }] = await Promise.all([
    // Fetch all prices ordered newest-first so buildLatestPriceMap picks the latest
    supabase
      .from('ingredient_prices')
      .select('*, product:products(id, internal_name, category, default_unit)')
      .order('product_id')
      .order('effective_date', { ascending: false })
      .order('created_at', { ascending: false }),

    // Only fetch izakaya-category menu items
    supabase
      .from('menu_items')
      .select(`
        *,
        ingredients:menu_item_ingredients(
          id,
          product_id,
          quantity,
          unit,
          product:products(id, internal_name, default_unit)
        )
      `)
      .eq('category', 'izakaya')
      .order('created_at', { ascending: true }),
  ])

  const latestPriceMap = buildLatestPriceMap(prices ?? [])

  const dishes: IzakayaDishRow[] = (menus ?? []).map((menu) => {
    const ingredients = (menu.ingredients ?? []) as Array<{
      id: string
      product_id: string
      quantity: number
      unit: string
      product: { id: string; internal_name: string; default_unit: string } | null
    }>

    const ingredientRows = ingredients.map((ing) => ({
      product_id: ing.product_id,
      product_name: ing.product?.internal_name ?? '—',
      quantity: Number(ing.quantity),
      unit: ing.unit,
      unit_cost: latestPriceMap.get(ing.product_id) ?? 0,
      has_price: latestPriceMap.has(ing.product_id),
    }))

    const cost = calculateDishCost(ingredientRows)
    const salePrice = Number(menu.sale_price)
    const costRatio = calculateFoodCostRatio(cost, salePrice)

    return {
      id: menu.id,
      name: menu.name,
      category: menu.category,
      sale_price: salePrice,
      cost_per_dish: cost,
      food_cost_ratio: costRatio,
      gross_profit: Math.round((salePrice - cost) * 100) / 100,
      status: getIzakayaStatus(costRatio),
      is_active: menu.is_active,
      updated_at: menu.created_at,
      ingredients: ingredientRows,
    }
  })

  return <SampleIzakayaContent dishes={dishes} />
}
