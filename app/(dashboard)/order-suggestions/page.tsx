export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { calcOrderSuggestions, DEMO_DAILY_SALES } from '@/lib/utils/inventory'
import { OrderSuggestionsContent } from './OrderSuggestionsContent'

export default async function OrderSuggestionsPage() {
  const supabase = await createClient()

  const [
    { data: balances },
    { data: menuIngredients },
    { data: orderedOrders },
  ] = await Promise.all([
    supabase
      .from('inventory_balances')
      .select('*, product:products(id, internal_name, category, default_unit), storage_location:storage_locations(id, name, type, zone)'),
    supabase
      .from('menu_item_ingredients')
      .select('menu_item_id, product_id, quantity, unit'),
    // Correctly fetch: purchase_orders → purchase_order_items → supplier_products (product_id)
    supabase
      .from('purchase_orders')
      .select(`
        id,
        delivery_date,
        status,
        items:purchase_order_items(
          ordered_quantity,
          unit,
          supplier_product:supplier_products(product_id)
        )
      `)
      .in('status', ['ordered', 'partial']),
  ])

  // Build incoming map: product_id → { quantity, nextDeliveryDate }
  const incomingByProduct = new Map<string, { quantity: number; nextDeliveryDate: string | null }>()

  for (const order of orderedOrders ?? []) {
    const typedOrder = order as unknown as {
      id: string
      delivery_date: string
      status: string
      items: Array<{
        ordered_quantity: number
        unit: string
        supplier_product: { product_id: string } | null
      }>
    }
    for (const item of typedOrder.items ?? []) {
      const productId = item.supplier_product?.product_id
      if (!productId) continue
      const qty = Number(item.ordered_quantity ?? 0)
      const existing = incomingByProduct.get(productId)
      if (!existing) {
        incomingByProduct.set(productId, { quantity: qty, nextDeliveryDate: typedOrder.delivery_date })
      } else {
        // Keep earliest delivery date
        const earliest =
          typedOrder.delivery_date < (existing.nextDeliveryDate ?? '9999')
            ? typedOrder.delivery_date
            : existing.nextDeliveryDate
        incomingByProduct.set(productId, {
          quantity: existing.quantity + qty,
          nextDeliveryDate: earliest,
        })
      }
    }
  }

  const suggestions = calcOrderSuggestions(
    balances ?? [],
    menuIngredients ?? [],
    incomingByProduct,
    DEMO_DAILY_SALES
  )

  return <OrderSuggestionsContent suggestions={suggestions} />
}
