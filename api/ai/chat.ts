import { createClient } from '@supabase/supabase-js';
import { aiChatRequestSchema } from '../../src/lib/validators.js';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => {
    json: (data: unknown) => void;
  };
}

interface ProposedAction {
  action_type: 'update_product_price' | 'update_product_status' | 'create_content_draft';
  preview_text: string;
  payload_json: Record<string, unknown>;
}

interface GeminiStructuredOutput {
  reply: string;
  proposed_action?: ProposedAction | null;
}

function getBearerToken(req: VercelRequest): string | null {
  const authHeader = req.headers.authorization ?? req.headers.Authorization;
  if (!authHeader || Array.isArray(authHeader)) return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice('Bearer '.length).trim();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode harus POST' });
  }

  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Sesi login tidak ditemukan (Bearer token hilang)' });
  }

  const parsed = aiChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Format input chat tidak valid',
      details: parsed.error.flatten(),
    });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !geminiApiKey) {
    return res.status(500).json({
      error: 'Konfigurasi environment server (Supabase / GEMINI_API_KEY) belum lengkap',
    });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return res.status(401).json({ error: 'Token tidak valid atau sudah kedaluwarsa' });
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (profileError || !profile) {
    return res.status(400).json({
      error: 'Profil bisnis belum dibuat di tabel profiles',
    });
  }

  const { data: products } = await supabase
    .from('products')
    .select('id, name, sku, status, base_cost, sewing_cost, label_cost, packaging_cost, other_cost, target_margin_percent, base_price')
    .eq('profile_id', profile.id)
    .limit(20);

  const { data: recentSales } = await supabase
    .from('sales_records')
    .select('product_id, variant_id, quantity, total_amount, sold_at, channel')
    .eq('profile_id', profile.id)
    .order('sold_at', { ascending: false })
    .limit(30);

  // Pastikan ada percakapan aktif
  let conversationId = parsed.data.conversationId ?? null;
  if (!conversationId) {
    const { data: newConv, error: convErr } = await supabase
      .from('ai_conversations')
      .insert({
        profile_id: profile.id,
        title: parsed.data.message.slice(0, 60),
      })
      .select('id')
      .single();

    if (convErr || !newConv) {
      return res.status(500).json({ error: 'Gagal membuat sesi percakapan AI' });
    }
    conversationId = newConv.id;
  }

  // Simpan pesan user
  await supabase.from('ai_messages').insert({
    conversation_id: conversationId,
    role: 'user',
    content: parsed.data.message,
  });

  const systemInstruction = `
Anda adalah Hubaba Assistant, mentor dan asisten operasional bisnis untuk brand "${profile.brand_name}" (toko: ${profile.shop_name}) yang berfokus pada produk Hijab Paris Jepang.
Gaya komunikasi: ${profile.communication_style}.
Margin minimum toko: ${profile.minimum_margin_percent}%.
Target omzet: ${profile.target_revenue}, Target order: ${profile.target_orders}.

Konteks produk saat ini: ${JSON.stringify(products ?? [])}
Konteks penjualan terbaru: ${JSON.stringify(recentSales ?? [])}

Jawablah dalam Bahasa Indonesia yang jelas, praktis, dan berbasis angka.
Jika pengguna meminta perubahan data penting (seperti mengubah harga dasar produk atau mengubah status produk), jangan mengklaim perubahan sudah tersimpan; isi "proposed_action" agar pengguna dapat menyetujuinya terlebih dahulu. Jika hanya tanya jawab/analisis/ide konten, set "proposed_action" menjadi null.

Kembalikan respons HANYA dalam format JSON valid dengan struktur:
{
  "reply": "teks jawaban untuk pengguna",
  "proposed_action": null | {
    "action_type": "update_product_price" | "update_product_status" | "create_content_draft",
    "preview_text": "ringkasan dampak perubahan",
    "payload_json": {}
  }
}
`.trim();

  const geminiResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      geminiApiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemInstruction}\n\nPertanyaan/Instruksi: ${parsed.data.message}` }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      }),
    }
  );

  if (!geminiResponse.ok) {
    const errText = await geminiResponse.text();
    return res.status(502).json({
      error: 'Gagal menghubungi Gemini API',
      detail: errText.slice(0, 300),
    });
  }

  const geminiJson = await geminiResponse.json();
  const rawText: string | undefined =
    geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;

  let structured: GeminiStructuredOutput = {
    reply: 'Maaf, respons AI sedang tidak dapat diproses.',
    proposed_action: null,
  };

  if (rawText) {
    try {
      structured = JSON.parse(rawText) as GeminiStructuredOutput;
    } catch {
      structured = { reply: rawText, proposed_action: null };
    }
  }

  let approvalRequest = null;
  if (structured.proposed_action && structured.proposed_action.action_type) {
    const { data: createdApproval } = await supabase
      .from('approval_requests')
      .insert({
        profile_id: profile.id,
        action_type: structured.proposed_action.action_type,
        payload_json: structured.proposed_action.payload_json ?? {},
        preview_text: structured.proposed_action.preview_text ?? 'Konfirmasi perubahan data',
        status: 'pending',
      })
      .select('*')
      .single();

    approvalRequest = createdApproval ?? null;
  }

  await supabase.from('ai_messages').insert({
    conversation_id: conversationId,
    role: 'assistant',
    content: structured.reply,
    requires_confirmation: Boolean(approvalRequest),
  });

  return res.status(200).json({
    conversationId,
    reply: structured.reply,
    approvalRequest,
  });
}