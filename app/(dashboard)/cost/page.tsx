export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { CostDashboardContent } from './CostDashboardContent'
import { buildLatestPriceMap, computeMenuCosts, buildPriceChanges } from '@/lib/utils/cost'

export default async function CostPage() {
  const supabase = await createClient()

  // Fetch all prices (newest first) with product info
  const { data: prices } = await supabase
    .from('ingredient_prices')
    .select('*, product:products(id, internal_name, category, default_unit)')
    .order('product_id')
    .order('effective_date', { ascending: false })
    .order('created_at', { ascending: false })

  // Fetch menus with ingredients + product names
  const { data: menus } = await supabase
    .from('menu_items')
    .select(`
      *,
      ingredients:menu_item_ingredients(
        *,
        product:products(id, internal_name, category, default_unit)
      )
    `)
    .order('created_at', { ascending: false })

  const priceList = prices ?? []
  const menuList = menus ?? []

  const latestPriceMap = buildLatestPriceMap(priceList)
  const menuCosts = computeMenuCosts(menuList as Parameters<typeof computeMenuCosts>[0], latestPriceMap)
  const priceChanges = buildPriceChanges(priceList)

  // Dashboard stats
  const activeMenuCosts = menuCosts.filter((m) => m.is_active)
  const avgCostRate = activeMenuCosts.length > 0
    ? activeMenuCosts.reduce((s, m) => s + m.cost_rate, 0) / activeMenuCosts.length
    : 0
  const highCostMenus = activeMenuCosts.filter((m) => m.cost_rate >= 30)

  // Recent price updates (last 10)
  const recentPrices = [...priceList]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 10)

  // Price updates this month
  const thisMonthStart = new Date()
  thisMonthStart.setDate(1)
  thisMonthStart.setHours(0, 0, 0, 0)
  const priceUpdatesThisMonth = priceList.filter(
    (p) => new Date(p.created_at) >= thisMonthStart
  ).length

  return (
    <CostDashboardContent
      avgCostRate={avgCostRate}
      activeMenuCount={activeMenuCosts.length}
      highCostMenuCount={highCostMenus.length}
      priceUpdatesThisMonth={priceUpdatesThisMonth}
      topHighCostMenus={menuCosts
        .filter((m) => m.is_active)
        .sort((a, b) => b.cost_rate - a.cost_rate)
        .slice(0, 5)}
      topRisingIngredients={priceChanges.filter((r) => r.change_rate > 0).slice(0, 5)}
      recentPriceUpdates={recentPrices}
    />
  )
}
