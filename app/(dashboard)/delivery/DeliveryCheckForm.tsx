'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { calcDeliveryStatus, calcDifference, statusLabel } from '@/lib/utils/delivery'
import { formatDate } from '@/lib/utils/format'
import type { DeliveryStatus, DeliveryItem, DeliveryPhoto, Delivery, AiSuggestionItem } from '@/lib/types'
import {
  ChevronLeft,
  Upload,
  X,
  CheckCircle2,
  Save,
  Camera,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

interface OrderItem {
  id: string
  ordered_quantity: number
  unit: string
  supplier_product: {
    id: string
    supplier_product_name: string
    product?: { internal_name: string }
  }
}

interface Order {
  id: string
  delivery_date: string
  order_reference_no: string | null
  supplier: { id: string; name: string; category: string }
  items: OrderItem[]
}

interface Props {
  delivery: Delivery
  order: Order
  deliveryItems: DeliveryItem[]
  photos: DeliveryPhoto[]
}

interface ItemState {
  deliveredQty: string
  note: string
  status: DeliveryStatus
  deliveryItemId: string | null
  saving: boolean
}

interface AiState {
  loading: boolean
  photoId: string | null
  results: AiSuggestionItem[]
  error: string | null
  expanded: boolean
}

export function DeliveryCheckForm({ delivery, order, deliveryItems, photos: initialPhotos }: Props) {
  const router = useRouter()
  const supabase = createClient()

  const initItemStates = (): Record<string, ItemState> => {
    const map: Record<string, ItemState> = {}
    order.items.forEach((item) => {
      const existing = deliveryItems.find((di) => di.purchase_order_item_id === item.id)
      map[item.id] = {
        deliveredQty: existing?.delivered_quantity != null ? String(existing.delivered_quantity) : '',
        note: existing?.note ?? '',
        status: existing?.status ?? 'pending',
        deliveryItemId: existing?.id ?? null,
        saving: false,
      }
    })
    return map
  }

  const [itemStates, setItemStates] = useState<Record<string, ItemState>>(initItemStates)
  const [globalNote, setGlobalNote] = useState(delivery.notes ?? '')
  const [photos, setPhotos] = useState<DeliveryPhoto[]>(initialPhotos)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [aiState, setAiState] = useState<AiState>({
    loading: false,
    photoId: null,
    results: [],
    error: null,
    expanded: true,
  })

  const updateItem = (itemId: string, field: keyof ItemState, value: string | DeliveryStatus) => {
    setItemStates((prev) => {
      const state = { ...prev[itemId] }
      if (field === 'deliveredQty') {
        const dqty = value === '' ? null : parseFloat(value as string)
        const ordered = order.items.find((i) => i.id === itemId)?.ordered_quantity ?? 0
        state.deliveredQty = value as string
        state.status = dqty !== null ? calcDeliveryStatus(ordered, dqty) : 'pending'
      } else if (field === 'status') {
        state.status = value as DeliveryStatus
      } else if (field === 'note') {
        state.note = value as string
      }
      return { ...prev, [itemId]: state }
    })
  }

  const saveItem = async (item: OrderItem) => {
    setItemStates((prev) => ({ ...prev, [item.id]: { ...prev[item.id], saving: true } }))
    const state = itemStates[item.id]
    const dqty = state.deliveredQty === '' ? null : parseFloat(state.deliveredQty)
    const diff = calcDifference(item.ordered_quantity, dqty)

    const payload = {
      delivery_id: delivery.id,
      purchase_order_item_id: item.id,
      delivered_quantity: dqty,
      difference: diff,
      status: state.status,
      note: state.note || null,
    }

    if (state.deliveryItemId) {
      await supabase.from('delivery_items').update(payload).eq('id', state.deliveryItemId)
    } else {
      const { data } = await supabase.from('delivery_items').insert(payload).select().single()
      if (data) {
        setItemStates((prev) => ({ ...prev, [item.id]: { ...prev[item.id], deliveryItemId: data.id } }))
      }
    }

    setItemStates((prev) => ({ ...prev, [item.id]: { ...prev[item.id], saving: false } }))
  }

  const saveAll = async () => {
    setSaving(true)
    await Promise.all(order.items.map(saveItem))

    const statuses = order.items.map((item) => itemStates[item.id].status)
    let overall: DeliveryStatus = 'matched'
    if (statuses.some((s) => s === 'issue')) overall = 'issue'
    else if (statuses.some((s) => s === 'shortage')) overall = 'shortage'
    else if (statuses.some((s) => s === 'excess')) overall = 'excess'
    else if (statuses.some((s) => s === 'pending')) overall = 'pending'

    await supabase
      .from('deliveries')
      .update({
        overall_status: overall,
        notes: globalNote || null,
        checked_at: new Date().toISOString(),
      })
      .eq('id', delivery.id)

    setSaving(false)
    router.refresh()
  }

  const handlePhotoUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploading(true)

    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop()
      const path = `${delivery.id}/${Date.now()}.${ext}`

      const { error: uploadErr } = await supabase.storage
        .from('delivery-photos')
        .upload(path, file, { cacheControl: '3600', upsert: false })

      if (!uploadErr) {
        const { data: photoRecord } = await supabase
          .from('delivery_photos')
          .insert({
            delivery_id: delivery.id,
            storage_path: path,
            file_name: file.name,
          })
          .select()
          .single()

        if (photoRecord) {
          setPhotos((prev) => [photoRecord, ...prev])
        }
      }
    }

    setUploading(false)
  }, [delivery.id, supabase])

  const removePhoto = async (photo: DeliveryPhoto) => {
    await supabase.storage.from('delivery-photos').remove([photo.storage_path])
    await supabase.from('delivery_photos').delete().eq('id', photo.id)
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
  }

  const getPhotoUrl = (path: string) => {
    const { data } = supabase.storage.from('delivery-photos').getPublicUrl(path)
    return data.publicUrl
  }

  const handleAiAnalyze = async (photo: DeliveryPhoto) => {
    setAiState({ loading: true, photoId: photo.id, results: [], error: null, expanded: true })

    // Pass order item names so Claude can align its naming
    const orderItemsContext = order.items.map((item) => ({
      name: item.supplier_product?.product?.internal_name ?? item.supplier_product?.supplier_product_name ?? '',
      unit: item.unit,
    }))

    try {
      const res = await fetch('/api/ai-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delivery_id: delivery.id,
          photo_id: photo.id,
          storage_path: photo.storage_path,
          order_items: orderItemsContext,
        }),
      })
      const data = await res.json()

      if (data.success) {
        setAiState({ loading: false, photoId: photo.id, results: data.suggestions, error: null, expanded: true })
      } else {
        setAiState({ loading: false, photoId: photo.id, results: [], error: data.error ?? '解析に失敗しました', expanded: true })
      }
    } catch {
      setAiState({ loading: false, photoId: photo.id, results: [], error: 'ネットワークエラーが発生しました', expanded: true })
    }
  }

  /**
   * Multi-strategy matching: exact → token overlap → single keyword
   * Returns the order item id and match confidence (0–3).
   */
  const findMatchedItem = (sugName: string) => {
    const normalize = (s: string) => s.toLowerCase().replace(/[\s　・]/g, '')
    const tokenize = (s: string) => s.toLowerCase().split(/[\s　・、,，]+/).filter(Boolean)

    const sug = normalize(sugName)
    const sugTokens = tokenize(sugName)

    let best: { itemId: string; score: number } | null = null

    for (const item of order.items) {
      const raw = item.supplier_product?.product?.internal_name ?? item.supplier_product?.supplier_product_name ?? ''
      const prod = normalize(raw)
      const prodTokens = tokenize(raw)

      // Strategy 1: exact normalized match
      if (prod === sug) return item.id

      // Strategy 2: one fully contains the other
      if (prod.includes(sug) || sug.includes(prod)) {
        const score = 2
        if (!best || score > best.score) best = { itemId: item.id, score }
        continue
      }

      // Strategy 3: token overlap (≥1 shared token of length ≥2)
      const shared = sugTokens.filter((t) => t.length >= 2 && prodTokens.some((p) => p.includes(t) || t.includes(p)))
      if (shared.length > 0) {
        const score = shared.length
        if (!best || score > best.score) best = { itemId: item.id, score }
      }
    }

    return best ? best.itemId : null
  }

  const applyAiSuggestion = (suggestion: AiSuggestionItem) => {
    const itemId = findMatchedItem(suggestion.name)
    if (itemId) {
      updateItem(itemId, 'deliveredQty', String(suggestion.quantity))
    }
  }

  const overallStatus = (() => {
    const statuses = order.items.map((item) => itemStates[item.id].status)
    if (statuses.every((s) => s === 'matched')) return 'matched'
    if (statuses.some((s) => s === 'issue')) return 'issue'
    if (statuses.some((s) => s === 'shortage')) return 'shortage'
    if (statuses.some((s) => s === 'excess')) return 'excess'
    if (statuses.every((s) => s === 'pending')) return 'pending'
    return 'pending'
  })()

  const confidenceColor = (c: number) => {
    if (c >= 0.8) return 'text-green-400'
    if (c >= 0.5) return 'text-yellow-400'
    return 'text-red-400'
  }

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Back */}
      <div className="flex items-center gap-2">
        <Link href="/delivery" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-3.5 h-3.5" />
          納品確認一覧
        </Link>
      </div>

      <PageHeader
        title={order.supplier.name}
        description={`納品日: ${formatDate(order.delivery_date)}${order.order_reference_no ? `  #${order.order_reference_no}` : ''}`}
        action={
          <div className="flex items-center gap-2">
            <StatusBadge status={overallStatus} />
            <Button onClick={saveAll} disabled={saving} size="sm" className="gap-1.5">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              保存する
            </Button>
          </div>
        }
      />

      {/* Items */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h3 className="text-sm font-semibold">発注アイテム確認</h3>
        </div>
        <div className="divide-y divide-border/50">
          {order.items.map((item) => {
            const state = itemStates[item.id]
            const dqty = state.deliveredQty === '' ? null : parseFloat(state.deliveredQty)
            const diff = calcDifference(item.ordered_quantity, dqty)
            const productName = item.supplier_product?.product?.internal_name ?? item.supplier_product?.supplier_product_name

            return (
              <div key={item.id} className="p-5">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{productName}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      発注数: <span className="font-medium text-foreground">{item.ordered_quantity}{item.unit}</span>
                    </p>
                  </div>
                  <StatusBadge status={state.status} />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">納品数</Label>
                    <div className="flex gap-1">
                      <Input
                        type="number"
                        placeholder="0"
                        value={state.deliveredQty}
                        onChange={(e) => updateItem(item.id, 'deliveredQty', e.target.value)}
                        onBlur={() => saveItem(item)}
                        className="bg-secondary/50 text-sm"
                        min="0"
                        step="0.1"
                      />
                      <span className="flex items-center text-xs text-muted-foreground px-2 bg-secondary rounded-md">
                        {item.unit}
                      </span>
                    </div>
                  </div>

                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">差異</Label>
                    <div className="h-9 flex items-center px-3 rounded-md bg-secondary/30 border border-border">
                      {diff !== null ? (
                        <span className={cn(
                          'text-sm font-semibold',
                          diff < 0 ? 'text-red-400' : diff > 0 ? 'text-orange-400' : 'text-green-400'
                        )}>
                          {diff > 0 ? '+' : ''}{diff}{item.unit}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </div>
                  </div>

                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">ステータス</Label>
                    <Select
                      value={state.status}
                      onValueChange={(v) => updateItem(item.id, 'status', v as DeliveryStatus)}
                    >
                      <SelectTrigger className="h-9 bg-secondary/50 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(['pending', 'matched', 'shortage', 'excess', 'issue'] as DeliveryStatus[]).map((s) => (
                          <SelectItem key={s} value={s}>{statusLabel(s)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="mt-3">
                  <Input
                    placeholder="メモ（任意）"
                    value={state.note}
                    onChange={(e) => updateItem(item.id, 'note', e.target.value)}
                    onBlur={() => saveItem(item)}
                    className="bg-secondary/50 text-xs h-8"
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* AI Suggestion Results */}
      {(aiState.results.length > 0 || aiState.error) && (
        <div className="bg-card border border-primary/30 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              AI解析結果
            </h3>
            <button
              onClick={() => setAiState((prev) => ({ ...prev, expanded: !prev.expanded }))}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {aiState.expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {aiState.expanded && (
            <div className="p-5">
              {aiState.error ? (
                <p className="text-sm text-red-400">{aiState.error}</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground mb-3">
                    写真から検出した商品一覧です。「適用」でその商品の納品数に反映されます。
                  </p>
                  {aiState.results.map((item, i) => {
                    const matchedItemId = findMatchedItem(item.name)
                    const matchedName = matchedItemId
                      ? (() => {
                          const o = order.items.find((oi) => oi.id === matchedItemId)
                          return o?.supplier_product?.product?.internal_name ?? o?.supplier_product?.supplier_product_name ?? null
                        })()
                      : null

                    return (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-secondary/40 border border-border"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            推定: <span className="text-foreground font-medium">{item.quantity}{item.unit ?? ''}</span>
                            <span className={cn('ml-3', confidenceColor(item.confidence))}>
                              信頼度 {Math.round(item.confidence * 100)}%
                            </span>
                            {matchedName && (
                              <span className="ml-3 text-primary/80">→ {matchedName}</span>
                            )}
                            {!matchedName && (
                              <span className="ml-3 text-muted-foreground/60">（発注リストに未一致）</span>
                            )}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={matchedName ? 'default' : 'outline'}
                          className="shrink-0 text-xs h-7 px-3"
                          disabled={!matchedName}
                          onClick={() => applyAiSuggestion(item)}
                        >
                          適用
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Photo Upload */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Camera className="w-4 h-4 text-muted-foreground" />
            納品写真
          </h3>
          <span className="text-xs text-muted-foreground">{photos.length}枚</span>
        </div>

        <div className="p-5 space-y-4">
          {/* Drop zone */}
          <label
            className={cn(
              'block border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
              dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-secondary/20'
            )}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              handlePhotoUpload(e.dataTransfer.files)
            }}
          >
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files)}
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
                <p className="text-sm text-muted-foreground">アップロード中...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="w-6 h-6 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">写真をドロップ・または選択</p>
                <p className="text-xs text-muted-foreground">JPG, PNG, HEIC対応</p>
              </div>
            )}
          </label>

          {/* Photo grid with AI analyze button */}
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {photos.map((photo) => (
                <div key={photo.id} className="space-y-2">
                  <div className="relative group aspect-square rounded-lg overflow-hidden bg-secondary">
                    <img
                      src={getPhotoUrl(photo.storage_path)}
                      alt={photo.file_name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button
                        onClick={() => removePhoto(photo)}
                        className="w-7 h-7 rounded-full bg-red-500/80 flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5 text-white" />
                      </button>
                    </div>
                    <p className="absolute bottom-0 left-0 right-0 text-[10px] text-white bg-black/60 px-1.5 py-1 truncate">
                      {photo.file_name}
                    </p>
                  </div>
                  {/* AI Analyze button per photo */}
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs h-7 gap-1.5"
                    disabled={aiState.loading}
                    onClick={() => handleAiAnalyze(photo)}
                  >
                    {aiState.loading && aiState.photoId === photo.id ? (
                      <><Loader2 className="w-3 h-3 animate-spin" />解析中...</>
                    ) : (
                      <><Sparkles className="w-3 h-3" />AI解析</>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Global Note */}
      <div className="bg-card border border-border rounded-xl p-5">
        <Label className="text-sm font-semibold mb-3 block">全体メモ</Label>
        <Textarea
          placeholder="納品全体のメモや特記事項を入力..."
          value={globalNote}
          onChange={(e) => setGlobalNote(e.target.value)}
          className="bg-secondary/50 text-sm resize-none"
          rows={3}
        />
      </div>

      {/* Save Button */}
      <div className="flex justify-end gap-2 pb-8">
        <Link href="/delivery">
          <Button variant="outline">キャンセル</Button>
        </Link>
        <Button onClick={saveAll} disabled={saving} className="gap-1.5">
          {saving ? (
            <><Loader2 className="w-4 h-4 animate-spin" />保存中...</>
          ) : (
            <><CheckCircle2 className="w-4 h-4" />確認完了・保存</>
          )}
        </Button>
      </div>
    </div>
  )
}
