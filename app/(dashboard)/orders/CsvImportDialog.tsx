'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Supplier, CsvRow } from '@/lib/types'
import { CsvSupplierProvider } from '@/integrations/suppliers/csv'
import { createClient } from '@/lib/supabase/client'
import { Upload, FileText, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  suppliers: Supplier[]
}

type Step = 'select' | 'preview' | 'result'

function parseCsv(text: string): CsvRow[] {
  const lines = text.split('\n').filter((l) => l.trim())
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
  return lines.slice(1).map((line) => {
    const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''))
    const row: CsvRow = {}
    headers.forEach((h, i) => { row[h] = vals[i] ?? '' })
    return row
  })
}

export function CsvImportDialog({ open, onOpenChange, suppliers }: Props) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [supplierId, setSupplierId] = useState('')
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0])
  const [rows, setRows] = useState<CsvRow[]>([])
  const [fileName, setFileName] = useState('')
  const [step, setStep] = useState<Step>('select')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ success: boolean; imported: number; errors: string[] } | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFile = (file: File) => {
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const parsed = parseCsv(text)
      setRows(parsed)
      setStep('preview')
    }
    reader.readAsText(file, 'utf-8')
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file?.name.endsWith('.csv')) handleFile(file)
  }

  const handleImport = async () => {
    if (!supplierId || rows.length === 0) return
    setLoading(true)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: profile } = await supabase
      .from('profiles')
      .select('store_id')
      .eq('id', user.id)
      .single()

    const provider = new CsvSupplierProvider()
    const res = await provider.importOrders(rows, {
      store_id: profile?.store_id ?? '',
      supplier_id: supplierId,
      delivery_date: deliveryDate,
    })

    setResult(res)
    setStep('result')
    setLoading(false)
    router.refresh()
  }

  const handleClose = () => {
    setStep('select')
    setRows([])
    setFileName('')
    setSupplierId('')
    setResult(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle>CSV取込</DialogTitle>
          <DialogDescription>
            発注先のCSVファイルをインポートします
          </DialogDescription>
        </DialogHeader>

        {step === 'select' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">発注先</Label>
              <Select value={supplierId} onValueChange={(v) => setSupplierId(v ?? '')}>
                <SelectTrigger className="bg-secondary/50">
                  <SelectValue placeholder="発注先を選択" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.filter(s => s.csv_enabled).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">納品予定日</Label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="bg-secondary/50"
              />
            </div>

            {/* Drop zone */}
            <div
              className={cn(
                'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
                dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-secondary/30'
              )}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-foreground font-medium">CSVファイルをドロップ</p>
              <p className="text-xs text-muted-foreground mt-1">または クリックして選択</p>
              <p className="text-[10px] text-muted-foreground mt-3">
                必須列: product_name, quantity, unit
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleFile(file)
                }}
              />
            </div>

            {/* CSV template hint */}
            <div className="bg-secondary/50 rounded-lg p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground mb-1">CSVフォーマット例:</p>
              <code className="block font-mono">product_name,quantity,unit</code>
              <code className="block font-mono">トマト,10,kg</code>
              <code className="block font-mono">牛肉,5,kg</code>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <FileText className="w-4 h-4 text-primary" />
              <span className="font-medium">{fileName}</span>
              <span className="text-muted-foreground">— {rows.length}行</span>
            </div>

            <div className="border border-border rounded-lg overflow-hidden max-h-48 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-secondary sticky top-0">
                  <tr>
                    {Object.keys(rows[0] ?? {}).map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 10).map((row, i) => (
                    <tr key={i} className="border-t border-border/50">
                      {Object.values(row).map((v, j) => (
                        <td key={j} className="px-3 py-2 text-foreground">{v}</td>
                      ))}
                    </tr>
                  ))}
                  {rows.length > 10 && (
                    <tr className="border-t border-border/50">
                      <td colSpan={99} className="px-3 py-2 text-center text-muted-foreground">
                        他 {rows.length - 10} 行...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setStep('select')}>戻る</Button>
              <Button onClick={handleImport} disabled={loading || !supplierId}>
                {loading ? <><Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />インポート中...</> : `${rows.length}件をインポート`}
              </Button>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            <div className={cn(
              'rounded-xl p-4 flex items-start gap-3',
              result.success ? 'bg-green-500/10 border border-green-500/20' : 'bg-yellow-500/10 border border-yellow-500/20'
            )}>
              {result.success ? (
                <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-medium">
                  {result.imported}件をインポートしました
                </p>
                {result.errors.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {result.errors.length}件のエラーがありました
                  </p>
                )}
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {result.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-400 bg-red-500/10 px-3 py-1.5 rounded">{e}</p>
                ))}
              </div>
            )}

            <Button className="w-full" onClick={handleClose}>閉じる</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
