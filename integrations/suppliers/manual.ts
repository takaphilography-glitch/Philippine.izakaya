import { SupplierProvider, type SupplierImportContext } from './base'
import type { ImportResult, CsvRow } from '@/lib/types'

export class ManualSupplierProvider extends SupplierProvider {
  name = 'Manual Entry'
  type = 'manual' as const

  async importOrders(_data: CsvRow[] | null, _context: SupplierImportContext): Promise<ImportResult> {
    // Manual entry is handled via the UI form directly
    return { success: true, imported: 0, errors: [] }
  }
}
