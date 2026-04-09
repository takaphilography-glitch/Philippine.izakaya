export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { DeliveryListContent } from './DeliveryListContent'
import type { PurchaseOrder } from '@/lib/types'

export default async function DeliveryPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; date?: string }>
}) {
  const params = await searchParams
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  // Fetch pending orders (no delivery yet or partially confirmed)
  const { data: orders } = await supabase
    .from('purchase_orders')
    .select(`
      *,
      supplier:suppliers (id, name, category),
      items:purchase_order_items (
        id,
        ordered_quantity,
        unit,
        supplier_product:supplier_products (
          id,
          supplier_product_name,
          product:products (internal_name)
        ),
        delivery_items (id, status)
      ),
      deliveries (id, overall_status)
    `)
    .gte('delivery_date', today)
    .order('delivery_date', { ascending: true })
    .limit(50)

  return (
    <DeliveryListContent
      orders={(orders ?? []) as any[]}
      highlightOrderId={params.order ?? null}
    />
  )
}
