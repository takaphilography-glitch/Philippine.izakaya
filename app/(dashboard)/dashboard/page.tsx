export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { DashboardContent } from './DashboardContent'
import type { OrderListRow } from '@/lib/types'

export default async function DashboardPage() {
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  // Fetch today's orders with delivery info
  const { data: rawRows } = await supabase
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
        delivery:deliveries (id)
      )
    `)
    .eq('purchase_orders.delivery_date', today)
    .order('purchase_orders(delivery_date)', { ascending: false })

  const rows: OrderListRow[] = (rawRows ?? []).map((r: any) => {
    const di = r.delivery_items?.[0]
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
      photo_count: 0,
      purchase_order_id: r.purchase_orders?.id ?? '',
      delivery_item_id: di?.id ?? null,
      delivery_id: di?.delivery_id ?? null,
      order_reference_no: r.purchase_orders?.order_reference_no ?? null,
    }
  })

  // Stats
  const totalToday = rows.length
  const pending = rows.filter((r) => r.status === 'pending').length
  const matched = rows.filter((r) => r.status === 'matched').length
  const withIssues = rows.filter((r) => ['shortage', 'excess', 'issue'].includes(r.status)).length

  // By supplier
  const supplierMap = new Map<string, { supplier_name: string; count: number }>()
  rows.forEach((r) => {
    const existing = supplierMap.get(r.supplier_id)
    if (existing) {
      existing.count++
    } else {
      supplierMap.set(r.supplier_id, { supplier_name: r.supplier_name, count: 1 })
    }
  })
  const bySupplier = Array.from(supplierMap.values())

  // Recent differences (non-matched)
  const recentDifferences = rows
    .filter((r) => ['shortage', 'excess', 'issue'].includes(r.status))
    .slice(0, 10)

  // All-time stats for reference
  const { count: totalOrders } = await supabase
    .from('purchase_order_items')
    .select('*', { count: 'exact', head: true })

  return (
    <DashboardContent
      stats={{ totalToday, pending, matched, withIssues, bySupplier, recentDifferences }}
      totalOrders={totalOrders ?? 0}
      today={today}
    />
  )
}
