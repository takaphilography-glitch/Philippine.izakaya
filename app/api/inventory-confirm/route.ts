import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { snapshot_id, estimate_id, confirmed_quantity, product_id, unit, confidence } = await req.json() as {
      snapshot_id: string
      estimate_id: string
      confirmed_quantity: number
      product_id: string | null
      unit: string
      confidence?: number | null
    }

    if (!snapshot_id || !estimate_id || confirmed_quantity == null) {
      return NextResponse.json({ success: false, error: '必須パラメータが不足しています' }, { status: 400 })
    }

    const supabase = await createClient()

    // 1. Update the estimate with confirmed values
    const { error: estErr } = await supabase
      .from('inventory_estimates')
      .update({
        confirmed_quantity,
        confirmed_at: new Date().toISOString(),
      })
      .eq('id', estimate_id)

    if (estErr) {
      return NextResponse.json({ success: false, error: estErr.message }, { status: 500 })
    }

    // 2. If matched to a product, upsert inventory_balances
    if (product_id) {
      // Get store_id from the snapshot
      const { data: snap } = await supabase
        .from('inventory_snapshots')
        .select('store_id, storage_location_id')
        .eq('id', snapshot_id)
        .single()

      if (snap) {
        const now = new Date().toISOString()
        const { error: balErr } = await supabase
          .from('inventory_balances')
          .upsert(
            {
              store_id: snap.store_id,
              product_id,
              storage_location_id: snap.storage_location_id,
              quantity: confirmed_quantity,
              unit,
              confidence: confidence ?? null,
              last_counted_at: now,
              updated_at: now,
            },
            { onConflict: 'store_id,product_id' }
          )

        if (balErr) {
          return NextResponse.json({ success: false, error: `在庫更新失敗: ${balErr.message}` }, { status: 500 })
        }
      }
    }

    // 3. Check if all estimates for this snapshot are confirmed → update snapshot status
    const { data: allEstimates } = await supabase
      .from('inventory_estimates')
      .select('confirmed_at')
      .eq('snapshot_id', snapshot_id)

    const allConfirmed = (allEstimates ?? []).every((e) => e.confirmed_at != null)
    if (allConfirmed) {
      await supabase
        .from('inventory_snapshots')
        .update({ status: 'confirmed' })
        .eq('id', snapshot_id)
    }

    return NextResponse.json({ success: true, all_confirmed: allConfirmed })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '不明なエラー'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
