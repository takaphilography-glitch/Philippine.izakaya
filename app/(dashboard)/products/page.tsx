export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { ProductMappingContent } from './ProductMappingContent'

export default async function ProductsPage() {
  const supabase = await createClient()

  const [{ data: products }, { data: suppliers }, { data: mappings }] = await Promise.all([
    supabase.from('products').select('*').order('internal_name'),
    supabase.from('suppliers').select('*').eq('is_active', true).order('name'),
    supabase
      .from('supplier_products')
      .select(`
        *,
        supplier:suppliers (id, name),
        product:products (id, internal_name, category, default_unit)
      `)
      .order('created_at', { ascending: false }),
  ])

  return (
    <ProductMappingContent
      products={products ?? []}
      suppliers={suppliers ?? []}
      mappings={mappings ?? []}
    />
  )
}
