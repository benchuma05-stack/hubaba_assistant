import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Edit3,
  Layers,
  Minus,
  PackagePlus,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { productCreateSchema, variantCreateSchema } from '../lib/validators';
import type { BusinessProfile, Product, ProductVariant } from '../types/database';

interface CatalogTabProps {
  profile: BusinessProfile | null;
  products: Product[];
  variants: ProductVariant[];
  onRefresh: () => Promise<void>;
  onSendToPricing: (product: Product) => void;
  onSendToLabel: (sku: string, labelText: string) => void;
}

const PRODUCT_STATUSES = [
  { value: 'ide', label: 'Ide' },
  { value: 'produksi', label: 'Produksi' },
  { value: 'quality_control', label: 'Quality Control' },
  { value: 'siap_difoto', label: 'Siap Difoto' },
  { value: 'siap_listing', label: 'Siap Listing' },
  { value: 'siap_launching', label: 'Siap Launching' },
  { value: 'aktif', label: 'Aktif Dijual' },
  { value: 'diarsipkan', label: 'Diarsipkan' },
] as const;

export default function CatalogTab({
  profile,
  products,
  variants,
  onRefresh,
  onSendToPricing,
  onSendToLabel,
}: CatalogTabProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingVariant, setSavingVariant] = useState(false);

  // Form Produk
  const [name, setName] = useState('');
  const [publicName, setPublicName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Hijab Segi Empat');
  const [material, setMaterial] = useState('Paris Jepang');
  const [widthCm, setWidthCm] = useState(110);
  const [lengthCm, setLengthCm] = useState(110);
  const [status, setStatus] = useState<Product['status']>('aktif');
  const [baseCost, setBaseCost] = useState(14500);
  const [sewingCost, setSewingCost] = useState(3500);
  const [labelCost, setLabelCost] = useState(800);
  const [packagingCost, setPackagingCost] = useState(1500);
  const [otherCost, setOtherCost] = useState(500);
  const [targetMarginPercent, setTargetMarginPercent] = useState(30);
  const [basePrice, setBasePrice] = useState(32500);
  const [notes, setNotes] = useState('');

  // Form Variasi Warna & Stok
  const [colorName, setColorName] = useState('');
  const [colorCode, setColorCode] = useState('#5C6B4F');
  const [sizeLabel, setSizeLabel] = useState('110 x 110 cm');
  const [variantSku, setVariantSku] = useState('');
  const [stock, setStock] = useState(0);
  const [extraCost] = useState(0);
  const [variantStatus, setVariantStatus] = useState<'belum_siap' | 'siap_jual' | 'habis'>('siap_jual');

  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    }
  }, [products, selectedProductId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const productVariants = useMemo(
    () => variants.filter((v) => v.product_id === selectedProductId),
    [variants, selectedProductId]
  );

  function resetProductForm() {
    setEditingProductId(null);
    setName('');
    setPublicName('');
    setSku('');
    setCategory('Hijab Segi Empat');
    setMaterial('Paris Jepang');
    setWidthCm(110);
    setLengthCm(110);
    setStatus('aktif');
    setBaseCost(14500);
    setSewingCost(3500);
    setLabelCost(800);
    setPackagingCost(1500);
    setOtherCost(500);
    setTargetMarginPercent(30);
    setBasePrice(32500);
    setNotes('');
  }

  function startEditProduct(product: Product) {
    setEditingProductId(product.id);
    setSelectedProductId(product.id);
    setName(product.name);
    setPublicName(product.public_name ?? '');
    setSku(product.sku ?? '');
    setCategory(product.category);
    setMaterial(product.material);
    setWidthCm(product.width_cm);
    setLengthCm(product.length_cm);
    setStatus(product.status);
    setBaseCost(product.base_cost);
    setSewingCost(product.sewing_cost);
    setLabelCost(product.label_cost);
    setPackagingCost(product.packaging_cost);
    setOtherCost(product.other_cost);
    setTargetMarginPercent(product.target_margin_percent);
    setBasePrice(product.base_price);
    setNotes(product.notes ?? '');
    setStatusMessage(null);
    setErrorMessage(null);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!profile?.id) {
      setErrorMessage('Profil bisnis belum ditemukan di Supabase. Pastikan baris pada tabel profiles sudah dibuat.');
      return;
    }

    const parsed = productCreateSchema.safeParse({
      name,
      public_name: publicName || null,
      sku: sku || null,
      category,
      material,
      width_cm: widthCm,
      length_cm: lengthCm,
      status,
      base_cost: baseCost,
      sewing_cost: sewingCost,
      label_cost: labelCost,
      packaging_cost: packagingCost,
      other_cost: otherCost,
      target_margin_percent: targetMarginPercent,
      base_price: basePrice,
      notes: notes || null,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Data produk tidak valid.');
      return;
    }

    setSavingProduct(true);
    try {
      if (editingProductId) {
        const { error } = await supabase
          .from('products')
          .update(parsed.data)
          .eq('id', editingProductId);
        if (error) throw error;
        setStatusMessage('Produk berhasil diperbarui.');
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert({
            ...parsed.data,
            profile_id: profile.id,
          })
          .select('id')
          .single();
        if (error) throw error;
        if (data?.id) {
          setSelectedProductId(data.id);
        }
        setStatusMessage('Produk baru berhasil ditambahkan.');
      }
      resetProductForm();
      await onRefresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteProduct(product: Product) {
    const confirmed = window.confirm(`Hapus produk "${product.name}" beserta seluruh variasinya?`);
    if (!confirmed) return;

    setErrorMessage(null);
    setStatusMessage(null);
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    if (selectedProductId === product.id) {
      setSelectedProductId('');
    }
    if (editingProductId === product.id) {
      resetProductForm();
    }
    setStatusMessage(`Produk "${product.name}" dihapus.`);
    await onRefresh();
  }

  async function handleAddVariant(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!selectedProductId) {
      setErrorMessage('Pilih atau buat produk terlebih dahulu sebelum menambah variasi warna.');
      return;
    }

    const parsed = variantCreateSchema.safeParse({
      product_id: selectedProductId,
      color_name: colorName,
      color_code: colorCode,
      size_label: sizeLabel,
      sku: variantSku || null,
      stock,
      extra_cost: extraCost,
      status: stock === 0 ? 'habis' : variantStatus,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Data variasi tidak valid.');
      return;
    }

    setSavingVariant(true);
    try {
      const { error } = await supabase.from('product_variants').insert(parsed.data);
      if (error) throw error;
      setColorName('');
      setVariantSku('');
      setStock(0);
      setVariantStatus('siap_jual');
      setStatusMessage('Variasi warna & stok berhasil ditambahkan.');
      await onRefresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan variasi.');
    } finally {
      setSavingVariant(false);
    }
  }

  async function handleAdjustStock(variant: ProductVariant, delta: number) {
    const nextStock = Math.max(0, variant.stock + delta);
    const nextStatus =
      nextStock === 0 ? 'habis' : variant.status === 'habis' ? 'siap_jual' : variant.status;

    const { error } = await supabase
      .from('product_variants')
      .update({ stock: nextStock, status: nextStatus })
      .eq('id', variant.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }
    await onRefresh();
  }

  async function handleDeleteVariant(variant: ProductVariant) {
    const confirmed = window.confirm(`Hapus variasi warna "${variant.color_name}"?`);
    if (!confirmed) return;

    const { error } = await supabase.from('product_variants').delete().eq('id', variant.id);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    setStatusMessage(`Variasi "${variant.color_name}" dihapus.`);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      {(statusMessage || errorMessage) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            errorMessage
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {errorMessage ?? statusMessage}
        </div>
      )}

      {/* Bagian 1: Form Tambah/Edit Produk + Daftar Produk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProduct}
          className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 space-y-3 text-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base inline-flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-[#5C6B4F]" />
              {editingProductId ? 'Edit Produk' : 'Tambah Produk Baru'}
            </h2>
            {editingProductId && (
              <button
                type="button"
                onClick={resetProductForm}
                className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"
              >
                <X className="w-3.5 h-3.5" /> Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="sm:col-span-2 space-y-1">
              <span className="text-xs text-stone-600">Nama Internal Produk *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Paris Jepang Polos Series 01"
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Nama Etalase / Publik</span>
              <input
                type="text"
                value={publicName}
                onChange={(e) => setPublicName(e.target.value)}
                placeholder="Hubaba Hijab Paris Jepang"
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Kode SKU Induk</span>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="HB-PJ-01"
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Bahan</span>
              <input
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Status Produk</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Product['status'])}
                className="w-full border rounded-lg px-2.5 py-1.5 bg-white"
              >
                {PRODUCT_STATUSES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Lebar (cm)</span>
              <input
                type="number"
                value={widthCm}
                onChange={(e) => setWidthCm(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Panjang (cm)</span>
              <input
                type="number"
                value={lengthCm}
                onChange={(e) => setLengthCm(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Biaya Bahan (Rp)</span>
              <input
                type="number"
                value={baseCost}
                onChange={(e) => setBaseCost(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Biaya Jahit (Rp)</span>
              <input
                type="number"
                value={sewingCost}
                onChange={(e) => setSewingCost(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Biaya Label (Rp)</span>
              <input
                type="number"
                value={labelCost}
                onChange={(e) => setLabelCost(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Biaya Kemasan (Rp)</span>
              <input
                type="number"
                value={packagingCost}
                onChange={(e) => setPackagingCost(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Biaya Lainnya (Rp)</span>
              <input
                type="number"
                value={otherCost}
                onChange={(e) => setOtherCost(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs text-stone-600">Harga Jual Dasar (Rp)</span>
              <input
                type="number"
                value={basePrice}
                onChange={(e) => setBasePrice(Number(e.target.value))}
                className="w-full border rounded-lg px-2.5 py-1.5"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-stone-600">Catatan Produk</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Jahit tepi rapi, handfeel lembut..."
              className="w-full border rounded-lg px-2.5 py-1.5"
            />
          </label>

          <button
            type="submit"
            disabled={savingProduct}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#5C6B4F] hover:bg-[#46523C] text-white py-2 text-sm font-medium disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingProduct ? 'Menyimpan...' : editingProductId ? 'Simpan Perubahan' : 'Simpan Produk'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Daftar Produk ({products.length})</h2>
            <span className="text-xs text-stone-500">Klik produk untuk kelola variasi warna</span>
          </div>

          {products.length === 0 ? (
            <p className="text-sm text-stone-500 py-6 text-center">
              Belum ada produk di katalog. Silakan tambahkan produk pertama di formulir sebelah kiri.
            </p>
          ) : (
            <div className="space-y-2.5">
              {products.map((prod) => {
                const totalHpp =
                  prod.base_cost +
                  prod.sewing_cost +
                  prod.label_cost +
                  prod.packaging_cost +
                  prod.other_cost;
                const prodVariantCount = variants.filter((v) => v.product_id === prod.id).length;
                const prodTotalStock = variants
                  .filter((v) => v.product_id === prod.id)
                  .reduce((sum, v) => sum + v.stock, 0);
                const isSelected = prod.id === selectedProductId;

                return (
                  <div
                    key={prod.id}
                    onClick={() => setSelectedProductId(prod.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-[#5C6B4F] bg-[#5C6B4F]/5'
                        : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{prod.name}</span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-stone-100 text-stone-700 capitalize">
                            {prod.status.replaceAll('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {prod.material} · {prod.width_cm}x{prod.length_cm} cm
                          {prod.sku ? ` · SKU: ${prod.sku}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onSendToPricing(prod)}
                          title="Hitung di Kalkulator Margin"
                          className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs hover:bg-stone-50"
                        >
                          <Calculator className="w-3.5 h-3.5 text-[#5C6B4F]" /> Margin
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditProduct(prod)}
                          title="Edit Produk"
                          className="rounded-md border border-stone-200 bg-white p-1.5 text-stone-600 hover:bg-stone-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(prod)}
                          title="Hapus Produk"
                          className="rounded-md border border-stone-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-stone-200/70 flex flex-wrap gap-4 text-xs text-stone-600">
                      <span>HPP: <strong>Rp {totalHpp.toLocaleString('id-ID')}</strong></span>
                      <span>Harga Jual: <strong>Rp {prod.base_price.toLocaleString('id-ID')}</strong></span>
                      <span>Variasi: <strong>{prodVariantCount} warna</strong></span>
                      <span>Total Stok: <strong>{prodTotalStock} pcs</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bagian 2: Kelola Variasi Warna & Stok untuk Produk Terpilih */}
      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-base inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#5C6B4F]" />
              Variasi Warna & Stok{selectedProduct ? `: ${selectedProduct.name}` : ''}
            </h2>
            <p className="text-xs text-stone-500">
              Tambahkan pilihan warna, SKU per warna, dan kelola stok siap jual.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddVariant} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-xs text-stone-600">Nama Warna *</span>
            <input
              type="text"
              required
              value={colorName}
              onChange={(e) => setColorName(e.target.value)}
              placeholder="Olive / Latte / Hitam"
              className="w-full border rounded-lg px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs text-stone-600">Swatch Warna</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value)}
                className="h-9 w-11 rounded border cursor-pointer"
              />
              <input
                type="text"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value)}
                className="w-full border rounded-lg px-2 py-1.5 text-xs uppercase"
              />
            </div>
          </label>

          <label className="space-y-1">
            <span className="text-xs text-stone-600">Ukuran</span>
            <input
              type="text"
              value={sizeLabel}
              onChange={(e) => setSizeLabel(e.target.value)}
              className="w-full border rounded-lg px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs text-stone-600">SKU Variasi</span>
            <input
              type="text"
              value={variantSku}
              onChange={(e) => setVariantSku(e.target.value)}
              placeholder="HB-PJ-OLV-110"
              className="w-full border rounded-lg px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs text-stone-600">Stok Awal (pcs)</span>
            <input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(Math.max(0, Number(e.target.value)))}
              className="w-full border rounded-lg px-2.5 py-1.5"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs text-stone-600">Status Awal</span>
            <select
              value={variantStatus}
              onChange={(e) =>
                setVariantStatus(e.target.value as 'belum_siap' | 'siap_jual' | 'habis')
              }
              className="w-full border rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="siap_jual">Siap Jual</option>
              <option value="belum_siap">Belum Siap</option>
              <option value="habis">Habis</option>
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={savingVariant || !selectedProductId}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5C6B4F] hover:bg-[#46523C] text-white py-2 text-sm font-medium disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {savingVariant ? 'Menambah...' : 'Tambah Warna'}
            </button>
          </div>
        </form>

        {productVariants.length === 0 ? (
          <p className="text-sm text-stone-500 py-3">
            Belum ada variasi warna untuk produk yang dipilih.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b text-xs text-stone-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Warna</th>
                  <th className="py-2 pr-3">Ukuran</th>
                  <th className="py-2 pr-3">SKU</th>
                  <th className="py-2 pr-3">Stok</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {productVariants.map((variant) => {
                  const qrCodeValue = variant.sku || `${selectedProduct?.sku ?? 'HB'}-${variant.color_name}`;
                  const qrLabel = `${selectedProduct?.name ?? 'Paris Jepang'} - ${variant.color_name} (${variant.size_label})`;

                  return (
                    <tr key={variant.id}>
                      <td className="py-2.5 pr-3">
                        <div className="inline-flex items-center gap-2 font-medium">
                          <span
                            className="w-4 h-4 rounded-full border border-stone-300 inline-block"
                            style={{ backgroundColor: variant.color_code }}
                          />
                          {variant.color_name}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-stone-600">{variant.size_label}</td>
                      <td className="py-2.5 pr-3 text-xs font-mono">{qrCodeValue}</td>
                      <td className="py-2.5 pr-3">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleAdjustStock(variant, -1)}
                            className="rounded border border-stone-300 p-1 hover:bg-stone-100"
                            title="Kurangi 1"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[2.2rem] text-center font-semibold">
                            {variant.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleAdjustStock(variant, 1)}
                            className="rounded border border-stone-300 p-1 hover:bg-stone-100"
                            title="Tambah 1"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`text-xs px-2 py-0.5 rounded capitalize ${
                            variant.stock === 0
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {variant.stock === 0 ? 'Habis' : variant.status.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onSendToLabel(qrCodeValue, qrLabel)}
                          className="inline-flex items-center gap-1 rounded border border-stone-200 px-2.5 py-1 text-xs hover:bg-stone-50"
                          title="Kirim ke Cetak Label QR"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#5C6B4F]" /> QR
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteVariant(variant)}
                          className="inline-flex items-center rounded border border-stone-200 p-1 text-red-600 hover:bg-red-50"
                          title="Hapus Variasi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}