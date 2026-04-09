'use client'

import { useState, useEffect } from 'react'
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
import type { Supplier, SupplierProduct } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import { Plus, Trash2, Loader2 } from 'lucide-react'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  suppliers: Supplier[]
}

interface ItemRow {
  supplier_product_id: string
  ordered_quantity: string
  unit: string
}

export function ManualOrderDialog({ open, onOpenChange, suppliers }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [supplierId, setSupplierId] = useState('')
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0])
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0])
  const [refNo, setRefNo] = useState('')
  const [items, setItems] = useState<ItemRow[]>([{ supplier_product_id: '', ordered_quantity: '', unit: '' }])
  const [supplierProducts, setSupplierProducts] = useState<SupplierProduct[]>([])
  const [loading, setLoading] = useState(false)
  const [storeId, setStoreId] = useState('')

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data } = await supabase.from('profiles').select('store_id').eq('id', user.id).single()
        setStoreId(data?.store_id ?? '')
      }
    }
    fetchUser()
  }, [])

  useEffect(() => {
    if (!supplierId) return
    supabase
      .from('supplier_products')
      .select('*, product:products(internal_name)')
      .eq('supplier_id', supplierId)
      .then(({ data }) => setSupplierProducts((data ?? []) as SupplierProduct[]))
  }, [supplierId])

  const addItem = () => setItems([...items, { supplier_product_id: '', ordered_quantity: '', unit: '' }])
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i))
  const updateItem = (i: number, key: keyof ItemRow, value: string) => {
    const next = [...items]
    next[i] = { ...next[i], [key]: value }
    if (key === 'supplier_product_id') {
      const sp = supplierProducts.find((p) => p.id === value)
      if (sp) next[i].unit = sp.unit
    }
    setItems(next)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supplierId || !storeId) return
    setLoading(true)

    const { data: order, error: orderErr } = await supabase
      .from('purchase_orders')
      .insert({
        store_id: storeId,
        supplier_id: supplierId,
        order_reference_no: refNo || null,
        order_date: orderDate,
        delivery_date: deliveryDate,
        status: 'ordered',
      })
      .select()
      .single()

    if (orderErr || !order) {
      setLoading(false)
      return
    }

    const validItems = items.filter((i) => i.supplier_product_id && i.ordered_quantity)
    await supabase.from('purchase_order_items').insert(
      validItems.map((item) => ({
        purchase_order_id: order.id,
        supplier_product_id: item.supplier_product_id,
        ordered_quantity: parseFloat(item.ordered_quantity),
        unit: item.unit,
      }))
    )

    setLoading(false)
    onOpenChange(false)
    router.refresh()
    // Reset
    setSupplierId('')
    setItems([{ supplier_product_id: '', ordered_quantity: '', unit: '' }])
    setRefNo('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>発注を手動登録</DialogTitle>
          <DialogDescription>発注情報を直接入力します</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">発注先 *</Label>
              <Select value={supplierId} onValueChange={(v) => setSupplierId(v ?? '')} required>
                <SelectTrigger className="bg-secondary/50">
                  <SelectValue placeholder="選択" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">伝票番号</Label>
              <Input
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                placeholder="任意"
                className="bg-secondary/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">発注日 *</Label>
              <Input
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="bg-secondary/50"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">納品予定日 *</Label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="bg-secondary/50"
                required
              />
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2">
            <Label className="text-xs">発注アイテム</Label>
            {items.map((item, i) => (
              <div key={i} className="flex gap-2 items-center">
                <Select
                  value={item.supplier_product_id}
                  onValueChange={(v) => updateItem(i, 'supplier_product_id', v ?? '')}
                  disabled={!supplierId}
                >
                  <SelectTrigger className="bg-secondary/50 flex-1 text-xs">
                    <SelectValue placeholder={supplierId ? '商品を選択' : '発注先を先に選択'} />
                  </SelectTrigger>
                  <SelectContent>
                    {supplierProducts.map((sp) => (
                      <SelectItem key={sp.id} value={sp.id}>
                        {(sp as any).product?.internal_name ?? sp.supplier_product_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  placeholder="数量"
                  value={item.ordered_quantity}
                  onChange={(e) => updateItem(i, 'ordered_quantity', e.target.value)}
                  className="bg-secondary/50 w-20 text-xs"
                  min="0"
                  step="0.1"
                />
                <Input
                  placeholder="単位"
                  value={item.unit}
                  onChange={(e) => updateItem(i, 'unit', e.target.value)}
                  className="bg-secondary/50 w-16 text-xs"
                />
                {items.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="w-7 h-7 text-muted-foreground hover:text-destructive"
                    onClick={() => removeItem(i)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full text-xs gap-1"
              onClick={addItem}
            >
              <Plus className="w-3.5 h-3.5" />
              アイテムを追加
            </Button>
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              キャンセル
            </Button>
            <Button type="submit" disabled={loading || !supplierId}>
              {loading ? <><Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />登録中...</> : '登録する'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
