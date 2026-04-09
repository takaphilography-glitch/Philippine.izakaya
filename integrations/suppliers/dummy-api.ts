import { SupplierProvider, type SupplierImportContext } from './base'
import type { ImportResult, CsvRow } from '@/lib/types'

/**
 * DummyApiSupplierProvider
 * Simulates a future API-based supplier integration.
 * Replace fetchFromApi() with real HTTP calls when available.
 */
export class DummyApiSupplierProvider extends SupplierProvider {
  name = 'API (Demo)'
  type = 'api' as const

  private async fetchFromApi(_supplierId: string, _deliveryDate: string): Promise<CsvRow[]> {
    // TODO: Replace with real API call
    // e.g. GET /api/v1/orders?delivery_date=...
    await new Promise((r) => setTimeout(r, 300))
    return [
      { product_name: 'Demo Product A', quantity: '10', unit: 'kg' },
      { product_name: 'Demo Product B', quantity: '5', unit: 'box' },
    ]
  }

  async importOrders(_data: CsvRow[] | null, context: SupplierImportContext): Promise<ImportResult> {
    try {
      await this.fetchFromApi(context.supplier_id, context.delivery_date)
      return { success: true, imported: 2, errors: [] }
    } catch (e) {
      return { success: false, imported: 0, errors: [(e as Error).message] }
    }
  }
}
