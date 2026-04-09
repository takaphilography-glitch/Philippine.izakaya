export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { DeliveryCheckForm } from '../DeliveryCheckForm'

export default async function DeliveryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: delivery } = await supabase
    .from('deliveries')
    .select('*')
    .eq('id', id)
    .single()

  if (!delivery) notFound()

  const { data: order } = await supabase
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
        )
      )
    `)
    .eq('id', delivery.purchase_order_id)
    .single()

  if (!order) notFound()

  const { data: deliveryItems } = await supabase
    .from('delivery_items')
    .select('*')
    .eq('delivery_id', id)

  const { data: photos } = await supabase
    .from('delivery_photos')
    .select('*')
    .eq('delivery_id', id)
    .order('created_at', { ascending: false })

  return (
    <DeliveryCheckForm
      delivery={delivery}
      order={order as any}
      deliveryItems={deliveryItems ?? []}
      photos={photos ?? []}
    />
  )
}
