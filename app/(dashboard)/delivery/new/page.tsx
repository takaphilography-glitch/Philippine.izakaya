export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DeliveryCheckForm } from '../DeliveryCheckForm'

export default async function NewDeliveryPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>
}) {
  const params = await searchParams
  if (!params.order) redirect('/delivery')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('store_id')
    .eq('id', user.id)
    .single()

  // Create delivery record
  const { data: existing } = await supabase
    .from('deliveries')
    .select('id')
    .eq('purchase_order_id', params.order)
    .single()

  if (existing) {
    redirect(`/delivery/${existing.id}`)
  }

  const { data: delivery, error } = await supabase
    .from('deliveries')
    .insert({
      store_id: profile?.store_id,
      purchase_order_id: params.order,
      overall_status: 'pending',
    })
    .select()
    .single()

  if (error || !delivery) redirect('/delivery')

  // Fetch the order with items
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
    .eq('id', params.order)
    .single()

  if (!order) redirect('/delivery')

  return (
    <DeliveryCheckForm
      delivery={delivery}
      order={order as any}
      deliveryItems={[]}
      photos={[]}
    />
  )
}
