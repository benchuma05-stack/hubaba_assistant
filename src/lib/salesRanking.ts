export type SalesVelocityTier = 'terlaris' | 'cukup_lancar' | 'lambat' | 'belum_ada_penjualan';

export type ProductionRecommendation =
  | 'prioritas_restock_segera'
  | 'jaga_stok_stabil'
  | 'optimasi_konten_atau_bundling'
  | 'uji_pasar_sebelum_restock';

export interface SalesRecordItem {
  id: string;
  productId: string;
  variantId?: string | null;
  channel: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  soldAt: string;
}

export interface VariantCandidate {
  variantId: string;
  productId: string;
  productName: string;
  colorName: string;
  colorCode: string;
  sizeLabel: string;
  sku?: string | null;
  currentStock: number;
}

export interface RankedVariantSales {
  rank: number;
  variantId: string;
  productId: string;
  productName: string;
  colorName: string;
  colorCode: string;
  sizeLabel: string;
  sku?: string | null;
  currentStock: number;
  totalUnitsSold: number;
  totalRevenue: number;
  dailyVelocity: number;
  daysOfCover: number | null;
  tier: SalesVelocityTier;
  recommendation: ProductionRecommendation;
  recommendationLabel: string;
}

export function buildVariantSalesRanking(
  variants: VariantCandidate[],
  sales: SalesRecordItem[],
  windowDays = 30
): RankedVariantSales[] {
  const safeWindowDays = Math.max(1, windowDays);

  const statsMap = new Map<string, { units: number; revenue: number }>();
  for (const record of sales) {
    if (!record.variantId) continue;
    const prev = statsMap.get(record.variantId) ?? { units: 0, revenue: 0 };
    const lineRevenue =
      record.totalAmount > 0 ? record.totalAmount : record.quantity * record.unitPrice;
    statsMap.set(record.variantId, {
      units: prev.units + Math.max(0, record.quantity),
      revenue: prev.revenue + Math.max(0, lineRevenue),
    });
  }

  const maxUnits = Math.max(
    0,
    ...variants.map((v) => statsMap.get(v.variantId)?.units ?? 0)
  );

  const enriched = variants.map((variant) => {
    const stat = statsMap.get(variant.variantId) ?? { units: 0, revenue: 0 };
    const totalUnitsSold = stat.units;
    const totalRevenue = Math.round(stat.revenue);
    const dailyVelocity = Number((totalUnitsSold / safeWindowDays).toFixed(2));
    const daysOfCover =
      dailyVelocity > 0 ? Number((variant.currentStock / dailyVelocity).toFixed(1)) : null;

    let tier: SalesVelocityTier = 'belum_ada_penjualan';
    if (totalUnitsSold === 0) {
      tier = 'belum_ada_penjualan';
    } else if (maxUnits > 0 && totalUnitsSold >= maxUnits * 0.65) {
      tier = 'terlaris';
    } else if (maxUnits > 0 && totalUnitsSold >= maxUnits * 0.25) {
      tier = 'cukup_lancar';
    } else {
      tier = 'lambat';
    }

    let recommendation: ProductionRecommendation = 'uji_pasar_sebelum_restock';
    let recommendationLabel = 'Uji pasar lewat foto/konten dulu sebelum tambah stok besar';

    if (tier === 'terlaris') {
      recommendation = 'prioritas_restock_segera';
      recommendationLabel =
        daysOfCover !== null && daysOfCover <= 10
          ? `Prioritas jahit ulang segera (sisa stok ±${daysOfCover} hari)`
          : 'Prioritas utama restock warna/SKU terlaris';
    } else if (tier === 'cukup_lancar') {
      recommendation = 'jaga_stok_stabil';
      recommendationLabel = 'Jaga stok stabil sesuai ritme penjualan';
    } else if (tier === 'lambat') {
      recommendation = 'optimasi_konten_atau_bundling';
      recommendationLabel = 'Tahan produksi besar; coba foto variasi, konten, atau bundling';
    }

    return {
      variantId: variant.variantId,
      productId: variant.productId,
      productName: variant.productName,
      colorName: variant.colorName,
      colorCode: variant.colorCode,
      sizeLabel: variant.sizeLabel,
      sku: variant.sku,
      currentStock: variant.currentStock,
      totalUnitsSold,
      totalRevenue,
      dailyVelocity,
      daysOfCover,
      tier,
      recommendation,
      recommendationLabel,
    };
  });

  enriched.sort((a, b) => {
    if (b.totalUnitsSold !== a.totalUnitsSold) {
      return b.totalUnitsSold - a.totalUnitsSold;
    }
    return b.totalRevenue - a.totalRevenue;
  });

  return enriched.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}