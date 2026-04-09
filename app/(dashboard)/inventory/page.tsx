export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { InventoryContent } from './InventoryContent'

export default async function InventoryPage() {
  const supabase = await createClient()

  const [
    { data: balances },
    { data: locations },
    { data: snapshots },
  ] = await Promise.all([
    supabase
      .from('inventory_balances')
      .select('*, product:products(id, internal_name, category, default_unit), storage_location:storage_locations(id, name, type, zone)')
      .order('last_counted_at', { ascending: false, nullsFirst: false }),
    supabase
      .from('storage_locations')
      .select('*')
      .order('name'),
    supabase
      .from('inventory_snapshots')
      .select('id, status, storage_location_id, captured_at')
      .order('captured_at', { ascending: false })
      .limit(50),
  ])

  const pendingSnapshotCount = (snapshots ?? []).filter(
    (s) => s.status === 'analyzed'
  ).length

  return (
    <InventoryContent
      balances={balances ?? []}
      locations={locations ?? []}
      pendingSnapshotCount={pendingSnapshotCount}
    />
  )
}
