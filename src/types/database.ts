export type ProductStatus =
  | 'ide'
  | 'produksi'
  | 'quality_control'
  | 'siap_difoto'
  | 'siap_listing'
  | 'siap_launching'
  | 'aktif'
  | 'diarsipkan';

export type VariantStatus = 'belum_siap' | 'siap_jual' | 'habis';

export type ProductionTaskStatus = 'belum' | 'proses' | 'selesai';
export type ProductionTaskPriority = 'rendah' | 'sedang' | 'tinggi';

export type ContentChannel = 'Shopee' | 'Instagram' | 'TikTok' | 'WhatsApp' | 'Lainnya';
export type ContentStatus = 'ide' | 'draft' | 'siap_diposting' | 'selesai';

export type MediaSourceType = 'upload_manual' | 'draft_prompt' | 'generator_ai';
export type MediaAssetStatus = 'generating' | 'ready' | 'failed' | 'archived';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface BusinessProfile {
  id: string;
  user_id: string;
  brand_name: string;
  shop_name: string;
  description: string | null;
  target_customer: string | null;
  positioning: string;
  communication_style: string;
  target_revenue: number;
  target_orders: number;
  minimum_margin_percent: number;
  launch_date: string | null;
  currency_code: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  profile_id: string;
  name: string;
  public_name: string | null;
  sku: string | null;
  category: string;
  material: string;
  description: string | null;
  width_cm: number;
  length_cm: number;
  sewing_notes: string | null;
  care_instructions: string | null;
  status: ProductStatus;
  base_cost: number;
  sewing_cost: number;
  label_cost: number;
  packaging_cost: number;
  other_cost: number;
  target_margin_percent: number;
  base_price: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  color_name: string;
  color_code: string;
  size_label: string;
  sku: string | null;
  stock: number;
  extra_cost: number;
  status: VariantStatus;
  created_at: string;
  updated_at: string;
}

export interface ProductionTask {
  id: string;
  product_id: string;
  step_order: number;
  title: string;
  description: string | null;
  assignee: string | null;
  status: ProductionTaskStatus;
  priority: ProductionTaskPriority;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PricingScenario {
  id: string;
  product_id: string;
  scenario_name: string;
  selling_price: number;
  discount_amount: number;
  voucher_percent: number;
  platform_fee_percent: number;
  ads_cost_per_order: number;
  total_cost: number;
  net_profit: number;
  margin_percent: number;
  created_at: string;
}

export interface ContentItem {
  id: string;
  profile_id: string;
  product_id: string | null;
  channel: ContentChannel;
  scheduled_at: string | null;
  title: string;
  hook: string | null;
  caption: string | null;
  call_to_action: string | null;
  media_type: string;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
}

export interface MediaAsset {
  id: string;
  profile_id: string;
  product_id: string | null;
  variant_id: string | null;
  content_item_id: string | null;
  asset_type: string;
  storage_path: string;
  public_url: string | null;
  prompt: string | null;
  source_type: MediaSourceType;
  is_primary: boolean;
  status: MediaAssetStatus;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
}

export interface SalesRecord {
  id: string;
  profile_id: string;
  product_id: string;
  variant_id: string | null;
  channel: string;
  quantity: number;
  unit_price: number;
  total_amount: number;
  sold_at: string;
  notes: string | null;
  created_at: string;
}

export interface LabelPrintLog {
  id: string;
  profile_id: string;
  product_id: string;
  variant_id: string | null;
  qr_payload: string;
  copies_printed: number;
  label_format: string;
  printed_at: string;
}

export interface ApprovalRequest {
  id: string;
  profile_id: string;
  action_type: string;
  payload_json: Record<string, unknown>;
  preview_text: string;
  status: ApprovalStatus;
  approved_at: string | null;
  rejected_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  profile_id: string;
  actor_type: 'user' | 'ai' | 'system';
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_json: Record<string, unknown> | null;
  after_json: Record<string, unknown> | null;
  created_at: string;
}