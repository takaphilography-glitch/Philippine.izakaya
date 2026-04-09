export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { SnapshotsContent } from './SnapshotsContent'

export default async function SnapshotsPage() {
  const supabase = await createClient()

  const [
    { data: snapshots },
    { data: locations },
    { data: products },
  ] = await Promise.all([
    supabase
      .from('inventory_snapshots')
      .select('*, storage_location:storage_locations(id, name, type, zone), estimates:inventory_estimates(id, detected_name, estimated_quantity, unit, confidence, matched_product_id, confirmed_quantity, confirmed_by, confirmed_at, matched_product:products(id, internal_name, default_unit))')
      .order('captured_at', { ascending: false })
      .limit(50),
    supabase
      .from('storage_locations')
      .select('*')
      .order('name'),
    supabase
      .from('products')
      .select('id, internal_name, default_unit')
      .order('internal_name'),
  ])

  return (
    <SnapshotsContent
      snapshots={snapshots ?? []}
      locations={locations ?? []}
      products={products ?? []}
    />
  )
}
