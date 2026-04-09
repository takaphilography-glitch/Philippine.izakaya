export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { PricesContent } from './PricesContent'

export default async function PricesPage() {
  const supabase = await createClient()

  const [{ data: products }, { data: prices }, { data: suppliers }] = await Promise.all([
    supabase.from('products').select('*').order('category').order('internal_name'),
    supabase
      .from('ingredient_prices')
      .select('*, product:products(id, internal_name, category, default_unit), supplier:suppliers(id, name)')
      .order('product_id')
      .order('effective_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('suppliers').select('id, name, category').order('name'),
  ])

  return (
    <PricesContent
      products={products ?? []}
      prices={prices ?? []}
      suppliers={suppliers ?? []}
    />
  )
}
