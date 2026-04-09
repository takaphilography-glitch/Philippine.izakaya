'use client'

import { useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { getStorageTypeConfig, SNAPSHOT_STATUS_CONFIG } from '@/lib/utils/inventory'
import { convertUnit, normalizeUnit } from '@/lib/utils/unit-conversion'
import { formatDate } from '@/lib/utils/format'
import type { InventorySnapshot, InventoryEstimate, StorageLocation } from '@/lib/types'
import {
  Camera,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Package,
  ChevronDown,
  ChevronUp,
  Loader2,
  ArrowRight,
} from 'lucide-react'

interface Product {
  id: string
  internal_name: string
  default_unit: string
}

interface Props {
  snapshots: InventorySnapshot[]
  locations: StorageLocation[]
  products: Product[]
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100)
  const color =
    pct >= 70 ? 'text-green-400 bg-green-500/15'
    : pct >= 40 ? 'text-yellow-400 bg-yellow-500/15'
    : 'text-red-400 bg-red-500/15'
  return (
    <span className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded', color)}>
      信頼度{pct}%
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const cfg = SNAPSHOT_STATUS_CONFIG[status as keyof typeof SNAPSHOT_STATUS_CONFIG] ?? SNAPSHOT_STATUS_CONFIG.pending
  return (
    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-md', cfg.colorClass, cfg.bgClass)}>
      {cfg.label}
    </span>
  )
}

function SnapshotImage({ imagePath }: { imagePath: string }) {
  const isDemo = imagePath.startsWith('demo/')
  if (isDemo) {
    return (
      <div className="w-full aspect-video bg-secondary rounded-lg flex flex-col items-center justify-center gap-2">
        <Camera className="w-8 h-8 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">デモ画像</p>
      </div>
    )
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const src = `${supabaseUrl}/storage/v1/object/public/delivery-photos/${imagePath}`
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="在庫スナップショット" className="w-full aspect-video object-cover rounded-lg" />
  )
}

interface EstimateRowProps {
  estimate: InventoryEstimate
  snapshotId: string
  products: Product[]
  onConfirmed: (snapshotId: string, estimateId: string, qty: number) => void
}

function EstimateRow({ estimate, snapshotId, products, onConfirmed }: EstimateRowProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>(
    estimate.matched_product_id ?? '__none'
  )
  const [qty, setQty] = useState<string>(
    estimate.confirmed_quantity != null
      ? String(estimate.confirmed_quantity)
      : String(estimate.estimated_quantity)
  )
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(estimate.confirmed_at != null)
  const [unitHint, setUnitHint] = useState<string | null>(null)

  // When product selection changes, try to auto-convert quantity to product's unit
  const handleProductChange = useCallback((productId: string) => {
    setSelectedProductId(productId)
    setSaved(false)
    if (productId === '__none') {
      setUnitHint(null)
      return
    }
    const product = products.find((p) => p.id === productId)
    if (!product) return
    const targetUnit = normalizeUnit(product.default_unit)
    const fromUnit = normalizeUnit(estimate.unit)
    if (fromUnit !== targetUnit) {
      const converted = convertUnit(Number(qty), fromUnit, targetUnit)
      if (converted !== null) {
        setQty(String(Math.round(converted * 1000) / 1000))
        setUnitHint(`${estimate.unit} → ${product.default_unit} に変換しました`)
      } else {
        setUnitHint(`単位が異なります（${estimate.unit} / ${product.default_unit}）`)
      }
    } else {
      setUnitHint(null)
    }
  }, [products, qty, estimate.unit])

  const handleConfirm = useCallback(async () => {
    const parsed = parseFloat(qty)
    if (isNaN(parsed) || parsed < 0) return
    setSaving(true)
    try {
      const productId = selectedProductId === '__none' ? null : selectedProductId
      const product = products.find((p) => p.id === productId)
      const unit = product ? product.default_unit : estimate.unit

      const res = await fetch('/api/inventory-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshot_id: snapshotId,
          estimate_id: estimate.id,
          confirmed_quantity: parsed,
          product_id: productId,
          unit,
          confidence: estimate.confidence,
        }),
      })
      if (res.ok) {
        setSaved(true)
        setUnitHint(null)
        onConfirmed(snapshotId, estimate.id, parsed)
      }
    } finally {
      setSaving(false)
    }
  }, [qty, snapshotId, estimate, selectedProductId, products, onConfirmed])

  const selectedProduct = products.find((p) => p.id === selectedProductId)
  const displayUnit = selectedProduct ? selectedProduct.default_unit : estimate.unit

  return (
    <div className={cn('px-4 py-3 space-y-2', saved && 'opacity-70')}>
      {/* Top row: detected name + confidence */}
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-sm font-medium text-foreground">{estimate.detected_name}</p>
        <ConfidenceBadge confidence={estimate.confidence} />
        {estimate.confidence < 0.5 && (
          <span className="text-[10px] text-yellow-400 flex items-center gap-0.5">
            <AlertTriangle className="w-3 h-3" /> 要確認
          </span>
        )}
      </div>

      {/* Product selector + quantity + confirm */}
      <div className="flex items-start gap-2 flex-wrap">
        {/* Product dropdown */}
        <div className="flex-1 min-w-[140px]">
          <select
            value={selectedProductId}
            onChange={(e) => handleProductChange(e.target.value)}
            disabled={saving || saved}
            className="w-full h-8 px-2 text-xs bg-secondary border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary text-foreground"
          >
            <option value="__none">（未マッチ）</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.internal_name}（{p.default_unit}）
              </option>
            ))}
          </select>
        </div>

        {/* AI estimate → arrow → confirmed quantity */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-xs text-muted-foreground">
            {estimate.estimated_quantity}{estimate.unit}
          </span>
          <ArrowRight className="w-3 h-3 text-muted-foreground" />
          <input
            type="number"
            min={0}
            step={0.01}
            value={qty}
            onChange={(e) => { setQty(e.target.value); setSaved(false) }}
            disabled={saving}
            className="w-20 h-8 px-2 text-sm text-right bg-secondary border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <span className="text-xs text-muted-foreground w-8">{displayUnit}</span>
        </div>

        {/* Confirm button / check */}
        {saved ? (
          <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0 mt-1.5" />
        ) : (
          <Button
            size="sm"
            variant={selectedProductId === '__none' ? 'outline' : 'default'}
            className="h-8 text-xs px-3 flex-shrink-0"
            onClick={handleConfirm}
            disabled={saving}
          >
            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : '確定'}
          </Button>
        )}
      </div>

      {/* Unit conversion hint */}
      {unitHint && (
        <p className="text-[10px] text-blue-400">{unitHint}</p>
      )}
    </div>
  )
}

function AnalyzeButton({ snapshotId, imagePath }: { snapshotId: string; imagePath: string }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAnalyze = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/inventory-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot_id: snapshotId, storage_path: imagePath }),
      })
      const data = await res.json()
      if (data.success) {
        window.location.reload()
      } else {
        setError(data.error ?? 'AI解析に失敗しました')
      }
    } catch {
      setError('ネットワークエラーが発生しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-3">
      {error && <p className="text-xs text-red-400 mb-2">{error}</p>}
      <Button size="sm" onClick={handleAnalyze} disabled={loading} className="gap-1.5">
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
        AI解析
      </Button>
    </div>
  )
}

interface SnapshotCardProps {
  snapshot: InventorySnapshot
  products: Product[]
  onEstimateConfirmed: (snapshotId: string, estimateId: string, qty: number) => void
}

function SnapshotCard({ snapshot, products, onEstimateConfirmed }: SnapshotCardProps) {
  const [expanded, setExpanded] = useState(snapshot.status === 'analyzed')
  const cfg = snapshot.storage_location
    ? getStorageTypeConfig(snapshot.storage_location.type)
    : getStorageTypeConfig('shelf')
  const estimates = snapshot.estimates ?? []
  const confirmedCount = estimates.filter((e) => e.confirmed_at != null).length
  const lowConfidenceCount = estimates.filter((e) => e.confidence < 0.5).length

  return (
    <div className={cn(
      'bg-card border rounded-xl overflow-hidden',
      snapshot.status === 'analyzed' ? 'border-yellow-500/30' : 'border-border'
    )}>
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3.5 cursor-pointer select-none"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border', cfg.bgClass, cfg.borderClass)}>
          <Camera className={cn('w-4 h-4', cfg.colorClass)} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground">
              {snapshot.storage_location?.name ?? '場所未設定'}
            </p>
            <StatusBadge status={snapshot.status} />
            {lowConfidenceCount > 0 && snapshot.status === 'analyzed' && (
              <span className="text-[10px] text-yellow-400 bg-yellow-500/10 px-1.5 py-0.5 rounded">
                低信頼度{lowConfidenceCount}品
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {formatDate(snapshot.captured_at)}
            {estimates.length > 0 && (
              <span className="ml-2">
                {snapshot.status === 'analyzed'
                  ? `確定 ${confirmedCount}/${estimates.length}品`
                  : `${estimates.length}品`}
              </span>
            )}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        )}
      </div>

      {expanded && (
        <div className="border-t border-border">
          <div className="p-4">
            <SnapshotImage imagePath={snapshot.image_path} />
          </div>

          {estimates.length === 0 ? (
            <div className="px-4 pb-4 text-center">
              {snapshot.status === 'pending' ? (
                <div className="py-6">
                  <Clock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">AI解析待ちです</p>
                  <AnalyzeButton snapshotId={snapshot.id} imagePath={snapshot.image_path} />
                </div>
              ) : (
                <div className="py-6">
                  <Package className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">推定データがありません</p>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Column headers */}
              <div className="px-4 py-2 bg-secondary/30 border-t border-border grid grid-cols-[1fr_auto] gap-2">
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">検出商品 → 確認数量</p>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide text-right">操作</p>
              </div>
              <div className="divide-y divide-border/50">
                {estimates.map((est) => (
                  <EstimateRow
                    key={est.id}
                    estimate={est}
                    snapshotId={snapshot.id}
                    products={products}
                    onConfirmed={onEstimateConfirmed}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function SnapshotsContent({ snapshots, locations: _locations, products }: Props) {
  const [snapshotList, setSnapshotList] = useState(snapshots)

  const handleEstimateConfirmed = useCallback(
    (snapshotId: string, estimateId: string, qty: number) => {
      setSnapshotList((prev) =>
        prev.map((snap) => {
          if (snap.id !== snapshotId) return snap
          const estimates = (snap.estimates ?? []).map((e) =>
            e.id === estimateId
              ? { ...e, confirmed_quantity: qty, confirmed_at: new Date().toISOString() }
              : e
          )
          const allConfirmed = estimates.every((e) => e.confirmed_at != null)
          return { ...snap, status: allConfirmed ? 'confirmed' : snap.status, estimates }
        })
      )
    },
    []
  )

  const pendingCount = snapshotList.filter((s) => s.status === 'analyzed').length
  const totalCount = snapshotList.length

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="スナップショット"
        description="在庫写真のAI推定結果を確認・確定します"
      />

      <div className="grid grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">全件</p>
            <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
              <Camera className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-foreground">{totalCount}</span>
            <span className="text-sm text-muted-foreground">件</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">未確定</p>
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', pendingCount > 0 ? 'bg-yellow-500/10' : 'bg-green-500/10')}>
              <AlertTriangle className={cn('w-4 h-4', pendingCount > 0 ? 'text-yellow-400' : 'text-green-400')} />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className={cn('text-2xl font-bold', pendingCount > 0 ? 'text-yellow-400' : 'text-green-400')}>{pendingCount}</span>
            <span className="text-sm text-muted-foreground">件</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs text-muted-foreground font-medium">確定済</p>
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-green-400">{totalCount - pendingCount}</span>
            <span className="text-sm text-muted-foreground">件</span>
          </div>
        </div>
      </div>

      {snapshotList.length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-16 text-center">
          <Camera className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">スナップショットがありません</p>
          <p className="text-xs text-muted-foreground">カメラで在庫写真を撮影してください</p>
        </div>
      ) : (
        <div className="space-y-4">
          {snapshotList.map((snap) => (
            <SnapshotCard
              key={snap.id}
              snapshot={snap}
              products={products}
              onEstimateConfirmed={handleEstimateConfirmed}
            />
          ))}
        </div>
      )}
    </div>
  )
}
