export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { OrdersContent } from './OrdersContent'
import type { OrderListRow, Supplier } from '@/lib/types'

interface SearchParams {
  date?: string
  supplier?: string
  status?: string
  q?: string
  action?: string
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const supabase = await createClient()

  // Fetch suppliers
  const { data: suppliers } = await supabase
    .from('suppliers')
    .select('*')
    .eq('is_active', true)
    .order('name')

  // Build query
  let query = supabase
    .from('purchase_order_items')
    .select(`
      id,
      ordered_quantity,
      unit,
      purchase_orders!inner (
        id,
        delivery_date,
        order_reference_no,
        supplier:suppliers (id, name)
      ),
      supplier_product:supplier_products (
        id,
        supplier_product_name,
        product:products (internal_name)
      ),
      delivery_items (
        id,
        delivery_id,
        delivered_quantity,
        difference,
        status,
        delivery:deliveries (
          id,
          delivery_photos (id)
        )
      )
    `)
    .order('purchase_orders(delivery_date)', { ascending: false })
    .limit(200)

  if (params.date) {
    query = query.eq('purchase_orders.delivery_date', params.date)
  }
  if (params.supplier) {
    query = query.eq('purchase_orders.supplier_id', params.supplier)
  }

  const { data: rawRows } = await query

  let rows: OrderListRow[] = (rawRows ?? []).map((r: any) => {
    const di = r.delivery_items?.[0]
    const photoCount = di?.delivery?.delivery_photos?.length ?? 0
    return {
      delivery_date: r.purchase_orders?.delivery_date ?? '',
      supplier_name: r.purchase_orders?.supplier?.name ?? '',
      supplier_id: r.purchase_orders?.supplier?.id ?? '',
      product_name: r.supplier_product?.product?.internal_name ?? r.supplier_product?.supplier_product_name ?? '',
      ordered_quantity: r.ordered_quantity,
      unit: r.unit,
      delivered_quantity: di?.delivered_quantity ?? null,
      difference: di?.difference ?? null,
      status: di?.status ?? 'pending',
      photo_count: photoCount,
      purchase_order_id: r.purchase_orders?.id ?? '',
      delivery_item_id: di?.id ?? null,
      delivery_id: di?.delivery_id ?? null,
      order_reference_no: r.purchase_orders?.order_reference_no ?? null,
    }
  })

  // Client-side filters
  if (params.status) {
    rows = rows.filter((r) => r.status === params.status)
  }
  if (params.q) {
    const q = params.q.toLowerCase()
    rows = rows.filter(
      (r) =>
        r.product_name.toLowerCase().includes(q) ||
        r.supplier_name.toLowerCase().includes(q)
    )
  }

  return (
    <OrdersContent
      rows={rows}
      suppliers={(suppliers ?? []) as Supplier[]}
      filters={{
        date: params.date ?? '',
        supplier: params.supplier ?? '',
        status: params.status ?? '',
        q: params.q ?? '',
      }}
      openAction={params.action ?? ''}
    />
  )
}
