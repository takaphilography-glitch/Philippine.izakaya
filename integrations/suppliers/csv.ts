import { SupplierProvider, type SupplierImportContext } from './base'
import type { ImportResult, CsvRow } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'

export class CsvSupplierProvider extends SupplierProvider {
  name = 'CSV Import'
  type = 'csv' as const

  async importOrders(rows: CsvRow[], context: SupplierImportContext): Promise<ImportResult> {
    const supabase = createClient()
    const errors: string[] = []
    let imported = 0

    try {
      // 1. Create purchase order
      const { data: order, error: orderError } = await supabase
        .from('purchase_orders')
        .insert({
          store_id: context.store_id,
          supplier_id: context.supplier_id,
          delivery_date: context.delivery_date,
          order_date: new Date().toISOString().split('T')[0],
          status: 'ordered',
        })
        .select()
        .single()

      if (orderError || !order) {
        return { success: false, imported: 0, errors: [orderError?.message ?? 'Failed to create order'] }
      }

      // 2. Fetch supplier products for mapping
      const { data: supplierProducts } = await supabase
        .from('supplier_products')
        .select('id, supplier_product_name, unit')
        .eq('supplier_id', context.supplier_id)

      const productMap = new Map(
        (supplierProducts ?? []).map((sp) => [sp.supplier_product_name.toLowerCase(), sp])
      )

      // 3. Insert order items
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        const productName = (row['product_name'] ?? row['商品名'] ?? row['品名'] ?? '').trim()
        const qty = this.normalizeQuantity(row['quantity'] ?? row['数量'] ?? row['発注数'] ?? '0')
        const unit = (row['unit'] ?? row['単位'] ?? '').trim()

        if (!productName) {
          errors.push(`Row ${i + 2}: product name missing`)
          continue
        }

        const matched = productMap.get(productName.toLowerCase())
        if (!matched) {
          errors.push(`Row ${i + 2}: product "${productName}" not found in mapping`)
          continue
        }

        const { error: itemError } = await supabase
          .from('purchase_order_items')
          .insert({
            purchase_order_id: order.id,
            supplier_product_id: matched.id,
            ordered_quantity: qty,
            unit: unit || matched.unit,
          })

        if (itemError) {
          errors.push(`Row ${i + 2}: ${itemError.message}`)
        } else {
          imported++
        }
      }

      return { success: errors.length === 0, imported, errors }
    } catch (e) {
      return { success: false, imported: 0, errors: [(e as Error).message] }
    }
  }
}
