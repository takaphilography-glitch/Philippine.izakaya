export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { MenusContent } from './MenusContent'
import { buildLatestPriceMap, computeMenuCosts } from '@/lib/utils/cost'

export default async function MenusPage() {
  const supabase = await createClient()

  const [{ data: menus }, { data: prices }, { data: products }] = await Promise.all([
    supabase
      .from('menu_items')
      .select(`
        *,
        ingredients:menu_item_ingredients(
          *,
          product:products(id, internal_name, category, default_unit)
        )
      `)
      .order('category')
      .order('name'),
    supabase
      .from('ingredient_prices')
      .select('*')
      .order('product_id')
      .order('effective_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('products')
      .select('*')
      .order('category')
      .order('internal_name'),
  ])

  const latestPriceMap = buildLatestPriceMap(prices ?? [])
  const menuCosts = computeMenuCosts(
    menus as Parameters<typeof computeMenuCosts>[0] ?? [],
    latestPriceMap
  )

  return (
    <MenusContent
      menuCosts={menuCosts}
      products={products ?? []}
      latestPrices={Object.fromEntries(latestPriceMap)}
    />
  )
}
