export interface PricingInput {
  baseCost: number;
  sewingCost: number;
  labelCost: number;
  packagingCost: number;
  otherCost: number;
  variantExtraCost?: number;
  sellingPrice: number;
  discountAmount?: number;
  voucherPercent?: number;
  platformFeePercent?: number;
  adsCostPerOrder?: number;
  minimumMarginPercent: number;
  targetMarginPercent?: number;
}

export interface PricingResult {
  totalCost: number;
  effectivePrice: number;
  voucherDeduction: number;
  platformFeeAmount: number;
  adsCost: number;
  netPriceAfterFees: number;
  netProfit: number;
  marginPercent: number;
  meetsMinimumMargin: boolean;
  minimumSellingPrice: number;
  recommendedSellingPrice: number;
}

function clampNonNegative(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) return 0;
  return value;
}

export function calculatePricing(input: PricingInput): PricingResult {
  const totalCost =
    clampNonNegative(input.baseCost) +
    clampNonNegative(input.sewingCost) +
    clampNonNegative(input.labelCost) +
    clampNonNegative(input.packagingCost) +
    clampNonNegative(input.otherCost) +
    clampNonNegative(input.variantExtraCost);

  const sellingPrice = clampNonNegative(input.sellingPrice);
  const discountAmount = clampNonNegative(input.discountAmount);
  const voucherPercent = Math.min(100, clampNonNegative(input.voucherPercent));
  const platformFeePercent = Math.min(100, clampNonNegative(input.platformFeePercent));
  const adsCost = clampNonNegative(input.adsCostPerOrder);

  const priceAfterDiscount = Math.max(0, sellingPrice - discountAmount);
  const voucherDeduction = (priceAfterDiscount * voucherPercent) / 100;
  const effectivePrice = Math.max(0, priceAfterDiscount - voucherDeduction);

  const platformFeeAmount = (effectivePrice * platformFeePercent) / 100;
  const netPriceAfterFees = effectivePrice - platformFeeAmount - adsCost;
  const netProfit = netPriceAfterFees - totalCost;

  const marginPercent =
    effectivePrice > 0 ? Number(((netProfit / effectivePrice) * 100).toFixed(2)) : 0;

  const minMarginDecimal = Math.min(0.95, clampNonNegative(input.minimumMarginPercent) / 100);
  const targetMarginDecimal = Math.min(
    0.95,
    clampNonNegative(input.targetMarginPercent ?? input.minimumMarginPercent) / 100
  );

  const feeRateDecimal = Math.min(0.95, (voucherPercent + platformFeePercent) / 100);
  const denominatorMin = 1 - feeRateDecimal - minMarginDecimal;
  const denominatorTarget = 1 - feeRateDecimal - targetMarginDecimal;

  const rawMinPrice =
    denominatorMin > 0.01 ? (totalCost + adsCost) / denominatorMin + discountAmount : totalCost;
  const rawTargetPrice =
    denominatorTarget > 0.01 ? (totalCost + adsCost) / denominatorTarget + discountAmount : rawMinPrice;

  const minimumSellingPrice = Math.ceil(rawMinPrice / 500) * 500;
  const recommendedSellingPrice = Math.ceil(Math.max(rawMinPrice, rawTargetPrice) / 500) * 500;

  return {
    totalCost: Math.round(totalCost),
    effectivePrice: Math.round(effectivePrice),
    voucherDeduction: Math.round(voucherDeduction),
    platformFeeAmount: Math.round(platformFeeAmount),
    adsCost: Math.round(adsCost),
    netPriceAfterFees: Math.round(netPriceAfterFees),
    netProfit: Math.round(netProfit),
    marginPercent,
    meetsMinimumMargin: marginPercent >= clampNonNegative(input.minimumMarginPercent),
    minimumSellingPrice,
    recommendedSellingPrice,
  };
}