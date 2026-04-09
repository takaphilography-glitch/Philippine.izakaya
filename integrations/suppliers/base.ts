import type { ImportResult, CsvRow } from '@/lib/types'

export interface SupplierImportContext {
  store_id: string
  supplier_id: string
  delivery_date: string
}

export abstract class SupplierProvider {
  abstract name: string
  abstract type: 'csv' | 'api' | 'manual'

  abstract importOrders(
    data: CsvRow[] | null,
    context: SupplierImportContext
  ): Promise<ImportResult>

  protected normalizeQuantity(value: string): number {
    const n = parseFloat(value.replace(/[^\d.]/g, ''))
    return isNaN(n) ? 0 : n
  }

  protected normalizeDate(value: string): string {
    // Accept YYYY/MM/DD, YYYY-MM-DD, MM/DD/YYYY
    const cleaned = value.trim()
    const iso = cleaned.replace(/\//g, '-')
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
    // MM/DD/YYYY
    const mdy = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`
    return cleaned
  }
}
