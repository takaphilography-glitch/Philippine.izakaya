// ============================================================
// Core Types
// ============================================================

// AI Vision suggestion item
export interface AiSuggestionItem {
  name: string
  quantity: number
  unit?: string
  confidence: number // 0-1
}

export interface AiSuggestion {
  id: string
  delivery_id: string
  photo_id: string | null
  suggestion_json: AiSuggestionItem[]
  model_used: string | null
  created_at: string
}

export interface AiAnalyzeResult {
  success: boolean
  suggestions: AiSuggestionItem[]
  model_used: string
  error?: string
}

export type UserRole = 'owner' | 'manager' | 'staff'
export type SupplierCategory = 'vegetables' | 'meat' | 'alcohol' | 'others'
export type IntegrationType = 'csv' | 'api' | 'manual'
export type OrderStatus = 'draft' | 'ordered' | 'delivered' | 'partial' | 'cancelled'
export type DeliveryStatus = 'pending' | 'matched' | 'shortage' | 'excess' | 'issue'

// ============================================================
// DB Models
// ============================================================

export interface Store {
  id: string
  name: string
  country: string
  currency: string
  timezone: string
  created_at: string
}

export interface Profile {
  id: string
  email: string
  role: UserRole
  store_id: string
  created_at: string
}

export interface Supplier {
  id: string
  store_id: string
  name: string
  category: SupplierCategory
  integration_type: IntegrationType
  api_enabled: boolean
  csv_enabled: boolean
  is_active: boolean
  notes: string | null
  created_at: string
}

export interface Product {
  id: string
  store_id: string
  internal_name: string
  category: string
  default_unit: string
  created_at: string
}

export interface SupplierProduct {
  id: string
  store_id: string
  supplier_id: string
  product_id: string
  supplier_product_name: string
  supplier_sku: string | null
  unit: string
  created_at: string
  // joined
  supplier?: Supplier
  product?: Product
}

export interface PurchaseOrder {
  id: string
  store_id: string
  supplier_id: string
  order_reference_no: string | null
  order_date: string
  delivery_date: string
  status: OrderStatus
  created_at: string
  // joined
  supplier?: Supplier
  items?: PurchaseOrderItem[]
}

export interface PurchaseOrderItem {
  id: string
  purchase_order_id: string
  supplier_product_id: string
  ordered_quantity: number
  unit: string
  created_at: string
  // joined
  supplier_product?: SupplierProduct
}

export interface Delivery {
  id: string
  store_id: string
  purchase_order_id: string
  checked_by: string | null
  checked_at: string | null
  notes: string | null
  overall_status: DeliveryStatus
  created_at: string
  // joined
  purchase_order?: PurchaseOrder
  items?: DeliveryItem[]
  photos?: DeliveryPhoto[]
}

export interface DeliveryItem {
  id: string
  delivery_id: string
  purchase_order_item_id: string
  delivered_quantity: number | null
  difference: number | null
  status: DeliveryStatus
  note: string | null
  created_at: string
  // joined
  purchase_order_item?: PurchaseOrderItem
}

export interface DeliveryPhoto {
  id: string
  delivery_id: string
  storage_path: string
  file_name: string
  created_at: string
}

// ============================================================
// View / Aggregated Types
// ============================================================

export interface OrderListRow {
  delivery_date: string
  supplier_name: string
  supplier_id: string
  product_name: string
  ordered_quantity: number
  unit: string
  delivered_quantity: number | null
  difference: number | null
  status: DeliveryStatus
  photo_count: number
  purchase_order_id: string
  delivery_item_id: string | null
  delivery_id: string | null
  order_reference_no: string | null
}

export interface DashboardStats {
  totalToday: number
  pending: number
  matched: number
  withIssues: number
  bySupplier: { supplier_name: string; count: number }[]
  recentDifferences: OrderListRow[]
}

// ============================================================
// Cost Management Types
// ============================================================

export interface IngredientPrice {
  id: string
  store_id: string
  product_id: string
  supplier_id: string | null
  unit_cost: number
  unit: string
  effective_date: string
  source_type: string
  created_at: string
  // joined
  product?: Product
  supplier?: Supplier
}

export interface MenuItem {
  id: string
  store_id: string
  name: string
  category: string
  sale_price: number
  is_active: boolean
  created_at: string
  // joined
  ingredients?: MenuItemIngredient[]
}

export interface MenuItemIngredient {
  id: string
  menu_item_id: string
  product_id: string
  quantity: number
  unit: string
  created_at: string
  // joined
  product?: Product
}

export interface MenuCostIngredientRow {
  product_id: string
  product_name: string
  quantity: number
  unit: string
  unit_cost: number
  subtotal: number
  has_price: boolean
}

export interface MenuCostResult {
  menu_item_id: string
  name: string
  category: string
  sale_price: number
  total_cost: number
  cost_rate: number // percentage 0-100
  profit: number
  is_active: boolean
  ingredients: MenuCostIngredientRow[]
}

export interface PriceChangeRow {
  product_id: string
  product_name: string
  current_cost: number
  prev_cost: number
  change_rate: number // percentage, can be negative
  unit: string
}

export type CostRateLevel = 'good' | 'warning' | 'danger'

// ============================================================
// Inventory Management Types
// ============================================================

export type StorageLocationType = 'refrigerator' | 'freezer' | 'shelf' | 'dry_storage'
export type SnapshotStatus = 'pending' | 'analyzed' | 'confirmed'
export type OrderSuggestionStatus = 'shortage' | 'ok' | 'excess'
export type OrderSuggestionUrgency = 'critical' | 'high' | 'medium' | 'low'

export interface StorageLocation {
  id: string
  store_id: string
  name: string
  type: StorageLocationType
  zone: string | null
  camera_id: string | null
  created_at: string
}

export interface InventorySnapshot {
  id: string
  store_id: string
  storage_location_id: string
  image_path: string
  captured_at: string
  analyzed_at: string | null
  status: SnapshotStatus
  created_at: string
  // joined
  storage_location?: StorageLocation
  estimates?: InventoryEstimate[]
}

export interface InventoryEstimate {
  id: string
  snapshot_id: string
  detected_name: string
  estimated_quantity: number
  unit: string
  confidence: number
  matched_product_id: string | null
  confirmed_quantity: number | null
  confirmed_by: string | null
  confirmed_at: string | null
  created_at: string
  // joined
  matched_product?: Product
}

export interface InventoryBalance {
  id: string
  store_id: string
  product_id: string
  storage_location_id: string | null
  quantity: number
  unit: string
  safety_stock: number
  confidence: number | null  // 0-1, null = manually set (trusted)
  last_counted_at: string | null
  updated_at: string
  // joined
  product?: Product
  storage_location?: StorageLocation
}

export interface OrderSuggestionRow {
  product_id: string
  product_name: string
  unit: string
  current_quantity: number
  safety_stock: number
  forecast_consumption_2days: number
  incoming_quantity: number
  recommended_quantity: number
  days_of_stock: number        // estimated days until stockout (ignoring safety)
  urgency: OrderSuggestionUrgency
  status: OrderSuggestionStatus
  storage_location_name: string | null
  next_delivery_date: string | null  // earliest incoming order delivery_date
  balance_confidence: number | null
  last_counted_at: string | null
}

// ============================================================
// CSV Import Types
// ============================================================

export interface CsvRow {
  [key: string]: string
}

export interface ImportResult {
  success: boolean
  imported: number
  errors: string[]
}

// ============================================================
// Form Types
// ============================================================

export interface SupplierFormData {
  name: string
  category: SupplierCategory
  integration_type: IntegrationType
  api_enabled: boolean
  csv_enabled: boolean
  is_active: boolean
  notes: string
}

export interface ManualOrderFormData {
  supplier_id: string
  delivery_date: string
  order_date: string
  order_reference_no: string
  items: ManualOrderItem[]
}

export interface ManualOrderItem {
  supplier_product_id: string
  ordered_quantity: number
  unit: string
}
