export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { SuppliersContent } from './SuppliersContent'
import type { Supplier } from '@/lib/types'

export default async function SuppliersPage() {
  const supabase = await createClient()

  const { data: suppliers } = await supabase
    .from('suppliers')
    .select('*')
    .order('name')

  return <SuppliersContent suppliers={(suppliers ?? []) as Supplier[]} />
}
