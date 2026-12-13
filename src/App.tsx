import { useEffect, useMemo, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  BarChart3,
  Boxes,
  Calculator,
  CheckCircle2,
  LogOut,
  MessageSquare,
  Package,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import CatalogTab from './components/CatalogTab';
import { supabase } from './lib/supabase';
import { calculatePricing } from './lib/pricing';
import { buildVariantSalesRanking } from './lib/salesRanking';
import type {
  ApprovalRequest,
  BusinessProfile,
  Product,
  ProductVariant,
  SalesRecord,
} from './types/database';

type ActiveTab = 'overview' | 'catalog' | 'pricing' | 'ranking' | 'labels' | 'ai';

export default function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [sales, setSales] = useState<SalesRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);

  // State kalkulator harga
  const [baseCost, setBaseCost] = useState(14500);
  const [sewingCost, setSewingCost] = useState(3500);
  const [labelCost, setLabelCost] = useState(800);
  const [packagingCost, setPackagingCost] = useState(1500);
  const [otherCost, setOtherCost] = useState(500);
  const [sellingPrice, setSellingPrice] = useState(32500);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [voucherPercent, setVoucherPercent] = useState(5);
  const [platformFeePercent, setPlatformFeePercent] = useState(8);
  const [adsCostPerOrder, setAdsCostPerOrder] = useState(1500);

  // State cetak label QR
  const [selectedSku, setSelectedSku] = useState('HB-PJ-OLV-110');
  const [selectedLabelText, setSelectedLabelText] = useState('Paris Jepang Olive 110x110');
  const [printCopies, setPrintCopies] = useState(4);

  // State AI Mentor
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState(
    'Halo! Saya Hubaba Assistant. Tanyakan analisis margin, warna terlaris, atau ide konten Hijab Paris Jepang Anda.'
  );
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const sess = data.session;
      setUserId(sess?.user?.id ?? null);
      setSessionEmail(sess?.user?.email ?? null);
      setAccessToken(sess?.access_token ?? null);
      if (sess?.user?.id) {
        void loadWorkspace(sess.user.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setUserId(sess?.user?.id ?? null);
      setSessionEmail(sess?.user?.email ?? null);
      setAccessToken(sess?.access_token ?? null);
      if (sess?.user?.id) {
        void loadWorkspace(sess.user.id);
      } else {
        setProfile(null);
        setProducts([]);
        setVariants([]);
        setSales([]);
        setApprovals([]);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function loadWorkspace(currentUserId: string) {
    let { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', currentUserId)
      .maybeSingle();

    // Buat profil default otomatis jika belum ada agar katalog bisa langsung dipakai
    if (!prof) {
      const { data: insertedProf } = await supabase
        .from('profiles')
        .insert({
          user_id: currentUserId,
          brand_name: 'Hubaba Hijab Collection',
          shop_name: 'hubaba.id',
        })
        .select('*')
        .single();
      prof = insertedProf;
    }

    if (prof) {
      setProfile(prof as BusinessProfile);
      const { data: prods } = await supabase
        .from('products')
        .select('*')
        .eq('profile_id', prof.id)
        .order('created_at', { ascending: false });

      const prodList = (prods ?? []) as Product[];
      setProducts(prodList);

      if (prodList.length > 0) {
        const prodIds = prodList.map((p) => p.id);
        const { data: vars } = await supabase
          .from('product_variants')
          .select('*')
          .in('product_id', prodIds)
          .order('created_at', { ascending: true });
        setVariants((vars ?? []) as ProductVariant[]);
      } else {
        setVariants([]);
      }

      const { data: salesRows } = await supabase
        .from('sales_records')
        .select('*')
        .eq('profile_id', prof.id)
        .order('sold_at', { ascending: false })
        .limit(100);
      setSales((salesRows ?? []) as SalesRecord[]);

      const { data: approvalRows } = await supabase
        .from('approval_requests')
        .select('*')
        .eq('profile_id', prof.id)
        .order('created_at', { ascending: false })
        .limit(20);
      setApprovals((approvalRows ?? []) as ApprovalRequest[]);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: authPassword,
    });
    setAuthLoading(false);
    if (error) {
      setAuthError(error.message);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  const pricingResult = useMemo(
    () =>
      calculatePricing({
        baseCost,
        sewingCost,
        labelCost,
        packagingCost,
        otherCost,
        sellingPrice,
        discountAmount,
        voucherPercent,
        platformFeePercent,
        adsCostPerOrder,
        minimumMarginPercent: profile?.minimum_margin_percent ?? 25,
        targetMarginPercent: 30,
      }),
    [
      baseCost,
      sewingCost,
      labelCost,
      packagingCost,
      otherCost,
      sellingPrice,
      discountAmount,
      voucherPercent,
      platformFeePercent,
      adsCostPerOrder,
      profile?.minimum_margin_percent,
    ]
  );

  const rankedVariants = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p.name]));
    const candidates = variants.map((v) => ({
      variantId: v.id,
      productId: v.product_id,
      productName: productMap.get(v.product_id) ?? 'Hijab Paris Jepang',
      colorName: v.color_name,
      colorCode: v.color_code,
      sizeLabel: v.size_label,
      sku: v.sku,
      currentStock: v.stock,
    }));

    return buildVariantSalesRanking(
      candidates,
      sales.map((s) => ({
        id: s.id,
        productId: s.product_id,
        variantId: s.variant_id,
        channel: s.channel,
        quantity: s.quantity,
        unitPrice: s.unit_price,
        totalAmount: s.total_amount,
        soldAt: s.sold_at,
      })),
      30
    );
  }, [products, variants, sales]);

  async function handleAskAi(e: React.FormEvent) {
    e.preventDefault();
    if (!aiPrompt.trim() || !accessToken) return;
    setAiBusy(true);
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          conversationId,
          message: aiPrompt.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiReply(data.error ?? 'Gagal mendapatkan respons AI.');
      } else {
        setConversationId(data.conversationId ?? null);
        setAiReply(data.reply ?? '');
        setAiPrompt('');
        if (userId) {
          void loadWorkspace(userId);
        }
      }
    } catch {
      setAiReply('Terjadi gangguan jaringan saat menghubungi server AI.');
    } finally {
      setAiBusy(false);
    }
  }

  async function handleApprovalDecision(approvalId: string, decision: 'approved' | 'rejected') {
    if (!accessToken) return;
    const resp = await fetch('/api/actions/approve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ approvalId, decision }),
    });
    if (resp.ok && userId) {
      void loadWorkspace(userId);
    }
  }

  if (!sessionEmail) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] p-4">
        <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5C6B4F] mb-2">
            <ShieldCheck className="w-4 h-4" /> Hubaba Assistant
          </div>
          <h1 className="text-xl font-bold text-stone-900">Masuk ke Workspace</h1>
          <p className="text-sm text-stone-600 mt-1">
            Gunakan akun Supabase Anda untuk mengelola katalog, margin, dan AI mentor.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-[#5C6B4F]"
                placeholder="admin@hubaba.id"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:border-[#5C6B4F]"
                placeholder="••••••••"
              />
            </div>
            {authError && <p className="text-xs text-red-600">{authError}</p>}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-lg bg-[#5C6B4F] hover:bg-[#46523C] text-white text-sm font-medium py-2.5 transition disabled:opacity-60"
            >
              {authLoading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-stone-900">
      <header className="no-print bg-white border-b border-stone-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#5C6B4F]">
              {profile?.brand_name ?? 'Hubaba Hijab Collection'} · {profile?.shop_name ?? 'hubaba.id'}
            </p>
            <h1 className="text-lg font-bold">Hubaba Assistant</h1>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: 'overview', label: 'Ringkasan', icon: Package },
              { id: 'catalog', label: 'Katalog', icon: Boxes },
              { id: 'pricing', label: 'Kalkulator Margin', icon: Calculator },
              { id: 'ranking', label: 'Ranking Terlaris', icon: BarChart3 },
              { id: 'labels', label: 'Label QR', icon: Printer },
              { id: 'ai', label: 'AI Mentor', icon: MessageSquare },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as ActiveTab)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border transition ${
                    active
                      ? 'bg-[#5C6B4F] text-white border-[#5C6B4F]'
                      : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-stone-600 hover:bg-stone-100"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Total Produk</p>
                <p className="text-2xl font-bold mt-1">{products.length}</p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Total Variasi / Warna</p>
                <p className="text-2xl font-bold mt-1">{variants.length}</p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Total Stok Tersedia</p>
                <p className="text-2xl font-bold mt-1">
                  {variants.reduce((sum, v) => sum + v.stock, 0)} pcs
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Catatan Penjualan</p>
                <p className="text-2xl font-bold mt-1">{sales.length}</p>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-base">Mulai Kelola Katalog Hijab</h2>
                <p className="text-xs text-stone-600 mt-0.5">
                  Tambahkan produk Paris Jepang, variasi warna, stok, lalu kirim langsung ke Kalkulator Margin atau Label QR.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="rounded-lg bg-[#5C6B4F] hover:bg-[#46523C] text-white px-4 py-2 text-xs font-medium"
              >
                Buka Tab Katalog
              </button>
            </div>
          </div>
        )}

        {activeTab === 'catalog' && (
          <CatalogTab
            profile={profile}
            products={products}
            variants={variants}
            onRefresh={async () => {
              if (userId) await loadWorkspace(userId);
            }}
            onSendToPricing={(product) => {
              setBaseCost(product.base_cost);
              setSewingCost(product.sewing_cost);
              setLabelCost(product.label_cost);
              setPackagingCost(product.packaging_cost);
              setOtherCost(product.other_cost);
              if (product.base_price > 0) {
                setSellingPrice(product.base_price);
              }
              setActiveTab('pricing');
            }}
            onSendToLabel={(skuValue, labelText) => {
              setSelectedSku(skuValue);
              setSelectedLabelText(labelText);
              setActiveTab('labels');
            }}
          />
        )}

        {activeTab === 'pricing' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="font-semibold text-base">Komponen Biaya & Harga Jual (IDR)</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Bahan</span>
                  <input type="number" value={baseCost} onChange={(e) => setBaseCost(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Jahit</span>
                  <input type="number" value={sewingCost} onChange={(e) => setSewingCost(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Label</span>
                  <input type="number" value={labelCost} onChange={(e) => setLabelCost(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Kemasan</span>
                  <input type="number" value={packagingCost} onChange={(e) => setPackagingCost(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Lainnya</span>
                  <input type="number" value={otherCost} onChange={(e) => setOtherCost(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Harga Jual</span>
                  <input type="number" value={sellingPrice} onChange={(e) => setSellingPrice(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Diskon (Rp)</span>
                  <input type="number" value={discountAmount} onChange={(e) => setDiscountAmount(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Voucher (%)</span>
                  <input type="number" value={voucherPercent} onChange={(e) => setVoucherPercent(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Admin/Platform (%)</span>
                  <input type="number" value={platformFeePercent} onChange={(e) => setPlatformFeePercent(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-stone-600">Biaya Iklan / Order (Rp)</span>
                  <input type="number" value={adsCostPerOrder} onChange={(e) => setAdsCostPerOrder(Number(e.target.value))} className="w-full border rounded-lg px-2.5 py-1.5" />
                </label>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3 text-sm">
              <h2 className="font-semibold text-base">Hasil Perhitungan</h2>
              <div className="flex justify-between py-1.5 border-b">
                <span>Total HPP / Biaya</span>
                <span className="font-semibold">Rp {pricingResult.totalCost.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b">
                <span>Harga Efektif</span>
                <span className="font-semibold">Rp {pricingResult.effectivePrice.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b">
                <span>Laba Bersih / Unit</span>
                <span className="font-bold text-[#5C6B4F]">Rp {pricingResult.netProfit.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b">
                <span>Margin Bersih</span>
                <span className={`font-bold ${pricingResult.meetsMinimumMargin ? 'text-emerald-700' : 'text-red-600'}`}>
                  {pricingResult.marginPercent}%
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b">
                <span>Harga Jual Minimum Aman</span>
                <span className="font-semibold">Rp {pricingResult.minimumSellingPrice.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Rekomendasi Harga Jual</span>
                <span className="font-semibold">Rp {pricingResult.recommendedSellingPrice.toLocaleString('id-ID')}</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ranking' && (
          <div className="bg-white border border-stone-200 rounded-xl p-5">
            <h2 className="font-semibold text-base mb-4">Ranking Penjualan Variasi (Terlaris ke Terlambat)</h2>
            {rankedVariants.length === 0 ? (
              <p className="text-sm text-stone-500">
                Belum ada data variasi/penjualan yang masuk. Tambahkan variasi di tab Katalog untuk melihat daftar peringkat.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b text-xs text-stone-500 uppercase">
                    <tr>
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Produk & Warna</th>
                      <th className="py-2 pr-3">Terjual</th>
                      <th className="py-2 pr-3">Stok</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Saran Produksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rankedVariants.map((row) => (
                      <tr key={row.variantId}>
                        <td className="py-2.5 pr-3 font-semibold">{row.rank}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium">{row.productName}</div>
                          <div className="text-xs text-stone-500">{row.colorName} · {row.sizeLabel}</div>
                        </td>
                        <td className="py-2.5 pr-3">{row.totalUnitsSold}</td>
                        <td className="py-2.5 pr-3">{row.currentStock}</td>
                        <td className="py-2.5 pr-3 capitalize">{row.tier.replaceAll('_', ' ')}</td>
                        <td className="py-2.5 text-xs">{row.recommendationLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'labels' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="no-print bg-white border border-stone-200 rounded-xl p-5 space-y-3 text-sm">
              <h2 className="font-semibold text-base">Generator Label QR Produk / Variasi</h2>
              <label className="block space-y-1">
                <span className="text-xs text-stone-600">Kode SKU / Payload QR</span>
                <input
                  type="text"
                  value={selectedSku}
                  onChange={(e) => setSelectedSku(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-600">Teks Ringkas Label</span>
                <input
                  type="text"
                  value={selectedLabelText}
                  onChange={(e) => setSelectedLabelText(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-600">Jumlah Salinan</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={printCopies}
                  onChange={(e) => setPrintCopies(Math.max(1, Number(e.target.value)))}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </label>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#5C6B4F] text-white px-4 py-2 text-sm font-medium"
              >
                <Printer className="w-4 h-4" /> Cetak Label
              </button>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <h2 className="no-print font-semibold text-base mb-3">Pratinjau Label</h2>
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: printCopies }).map((_, idx) => (
                  <div
                    key={idx}
                    className="border border-dashed border-stone-400 rounded-lg p-3 flex flex-col items-center text-center gap-1.5"
                  >
                    <QRCodeCanvas value={selectedSku || 'HUBABA'} size={72} />
                    <p className="text-[11px] font-bold tracking-wide">{selectedSku}</p>
                    <p className="text-[10px] text-stone-600">{selectedLabelText}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
              <h2 className="font-semibold text-base">Hubaba AI Mentor</h2>
              <div className="rounded-lg bg-stone-50 border border-stone-200 p-3.5 text-sm whitespace-pre-line min-h-[120px]">
                {aiReply}
              </div>
              <form onSubmit={handleAskAi} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Contoh: Evaluasi margin hijab Paris Jepang dengan HPP 20.800 dan harga jual 32.500..."
                  className="w-full border rounded-lg p-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={aiBusy}
                  className="rounded-lg bg-[#5C6B4F] text-white px-4 py-2 text-sm font-medium disabled:opacity-60"
                >
                  {aiBusy ? 'Memproses...' : 'Kirim ke AI'}
                </button>
              </form>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="font-semibold text-base">Antrean Persetujuan Aksi (Approval)</h2>
              {approvals.length === 0 ? (
                <p className="text-sm text-stone-500">Belum ada permintaan persetujuan aksi.</p>
              ) : (
                approvals.map((reqItem) => (
                  <div key={reqItem.id} className="border border-stone-200 rounded-lg p-3 text-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-xs uppercase text-[#5C6B4F]">
                        {reqItem.action_type}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-stone-100">{reqItem.status}</span>
                    </div>
                    <p className="text-stone-700">{reqItem.preview_text}</p>
                    {reqItem.status === 'pending' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleApprovalDecision(reqItem.id, 'approved')}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-700 text-white px-3 py-1 text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleApprovalDecision(reqItem.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-md bg-stone-200 text-stone-800 px-3 py-1 text-xs"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}