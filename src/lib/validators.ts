import { z } from 'zod';

export const profileUpdateSchema = z.object({
  brand_name: z.string().trim().min(2).max(120),
  shop_name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  target_customer: z.string().trim().max(500).nullable().optional(),
  positioning: z.string().trim().min(2).max(60).default('modis'),
  communication_style: z.string().trim().min(2).max(120).default('hangat, jelas, dan edukatif'),
  target_revenue: z.coerce.number().min(0).max(100_000_000_000).default(0),
  target_orders: z.coerce.number().int().min(0).max(10_000_000).default(0),
  minimum_margin_percent: z.coerce.number().min(0).max(95).default(25),
  launch_date: z.string().trim().nullable().optional(),
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  public_name: z.string().trim().max(180).nullable().optional(),
  sku: z.string().trim().max(80).nullable().optional(),
  category: z.string().trim().min(2).max(80).default('Hijab Segi Empat'),
  material: z.string().trim().min(2).max(100).default('Paris Jepang'),
  description: z.string().trim().max(2000).nullable().optional(),
  width_cm: z.coerce.number().min(10).max(300).default(110),
  length_cm: z.coerce.number().min(10).max(300).default(110),
  sewing_notes: z.string().trim().max(1000).nullable().optional(),
  care_instructions: z.string().trim().max(1000).nullable().optional(),
  status: z
    .enum([
      'ide',
      'produksi',
      'quality_control',
      'siap_difoto',
      'siap_listing',
      'siap_launching',
      'aktif',
      'diarsipkan',
    ])
    .default('produksi'),
  base_cost: z.coerce.number().min(0).default(0),
  sewing_cost: z.coerce.number().min(0).default(0),
  label_cost: z.coerce.number().min(0).default(0),
  packaging_cost: z.coerce.number().min(0).default(0),
  other_cost: z.coerce.number().min(0).default(0),
  target_margin_percent: z.coerce.number().min(0).max(95).default(30),
  base_price: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export const variantCreateSchema = z.object({
  product_id: z.string().uuid(),
  color_name: z.string().trim().min(1).max(80),
  color_code: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default('#5C6B4F'),
  size_label: z.string().trim().min(1).max(60).default('110 x 110 cm'),
  sku: z.string().trim().max(80).nullable().optional(),
  stock: z.coerce.number().int().min(0).default(0),
  extra_cost: z.coerce.number().min(0).default(0),
  status: z.enum(['belum_siap', 'siap_jual', 'habis']).default('belum_siap'),
});

export const salesRecordCreateSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  channel: z.string().trim().min(1).max(60).default('Shopee'),
  quantity: z.coerce.number().int().min(1).max(100_000),
  unit_price: z.coerce.number().min(0).default(0),
  sold_at: z.string().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const labelPrintLogSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  qr_payload: z.string().trim().min(1).max(500),
  copies_printed: z.coerce.number().int().min(1).max(1000).default(1),
  label_format: z.string().trim().min(1).max(60).default('thermal_50x30'),
});

export const aiChatRequestSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  message: z.string().trim().min(1).max(4000),
  focusProductId: z.string().uuid().nullable().optional(),
});

export const approveRequestSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected']),
});