export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { HistoryContent } from './HistoryContent'

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; supplier?: string; status?: string }>
}) {
  const params = await searchParams
  const supabase = await createClient()

  const today = new Date().toISOString().split('T')[0]
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const from = params.from ?? thirtyDaysAgo
  const to = params.to ?? today

  let query = supabase
    .from('deliveries')
    .select(`
      *,
      purchase_order:purchase_orders (
        id,
        delivery_date,
        order_reference_no,
        supplier:suppliers (id, name, category)
      ),
      items:delivery_items (
        id,
        delivered_quantity,
        difference,
        status,
        purchase_order_item:purchase_order_items (
          ordered_quantity,
          unit,
          supplier_product:supplier_products (
            supplier_product_name,
            product:products (internal_name)
          )
        )
      ),
      photos:delivery_photos (id)
    `)
    .gte('purchase_orders.delivery_date', from)
    .lte('purchase_orders.delivery_date', to)
    .order('created_at', { ascending: false })
    .limit(100)

  if (params.status) {
    query = query.eq('overall_status', params.status)
  }
  if (params.supplier) {
    query = query.eq('purchase_orders.supplier_id', params.supplier)
  }

  const { data: deliveries } = await query
  const { data: suppliers } = await supabase.from('suppliers').select('id, name').order('name')

  return (
    <HistoryContent
      deliveries={deliveries ?? []}
      suppliers={suppliers ?? []}
      filters={{ from, to, supplier: params.supplier ?? '', status: params.status ?? '' }}
    />
  )
}
