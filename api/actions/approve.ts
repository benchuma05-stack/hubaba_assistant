import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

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

const approveSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected']),
});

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
    return res.status(401).json({ error: 'Sesi login tidak ditemukan' });
  }

  const parsed = approveSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Permintaan persetujuan tidak valid' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap' });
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
    return res.status(401).json({ error: 'Sesi tidak valid' });
  }

  const { data: approval, error: fetchError } = await supabase
    .from('approval_requests')
    .select('*')
    .eq('id', parsed.data.approvalId)
    .single();

  if (fetchError || !approval) {
    return res.status(404).json({ error: 'Permintaan persetujuan tidak ditemukan' });
  }

  if (approval.status !== 'pending') {
    return res.status(409).json({ error: 'Permintaan ini sudah diproses sebelumnya' });
  }

  const nowIso = new Date().toISOString();

  if (parsed.data.decision === 'rejected') {
    const { data: rejectedRow } = await supabase
      .from('approval_requests')
      .update({
        status: 'rejected',
        rejected_at: nowIso,
      })
      .eq('id', approval.id)
      .select('*')
      .single();

    await supabase.from('audit_logs').insert({
      profile_id: approval.profile_id,
      actor_type: 'user',
      action: 'reject_ai_action',
      entity_type: 'approval_request',
      entity_id: approval.id,
      before_json: { status: 'pending' },
      after_json: { status: 'rejected' },
    });

    return res.status(200).json({ approval: rejectedRow });
  }

  // Eksekusi aksi yang disetujui
  const payload = (approval.payload_json ?? {}) as Record<string, unknown>;

  if (approval.action_type === 'update_product_price') {
    const productId = String(payload.product_id ?? '');
    const newPrice = Number(payload.base_price ?? 0);

    if (productId && !Number.isNaN(newPrice) && newPrice >= 0) {
      const { data: beforeProd } = await supabase
        .from('products')
        .select('id, base_price')
        .eq('id', productId)
        .single();

      await supabase
        .from('products')
        .update({ base_price: newPrice })
        .eq('id', productId);

      await supabase.from('audit_logs').insert({
        profile_id: approval.profile_id,
        actor_type: 'ai',
        action: 'update_product_price',
        entity_type: 'product',
        entity_id: productId,
        before_json: beforeProd ?? null,
        after_json: { base_price: newPrice },
      });
    }
  } else if (approval.action_type === 'update_product_status') {
    const productId = String(payload.product_id ?? '');
    const newStatus = String(payload.status ?? '');

    if (productId && newStatus) {
      const { data: beforeProd } = await supabase
        .from('products')
        .select('id, status')
        .eq('id', productId)
        .single();

      await supabase
        .from('products')
        .update({ status: newStatus })
        .eq('id', productId);

      await supabase.from('audit_logs').insert({
        profile_id: approval.profile_id,
        actor_type: 'ai',
        action: 'update_product_status',
        entity_type: 'product',
        entity_id: productId,
        before_json: beforeProd ?? null,
        after_json: { status: newStatus },
      });
    }
  } else if (approval.action_type === 'create_content_draft') {
    const title = String(payload.title ?? 'Draft Konten Hubaba');
    const channel = String(payload.channel ?? 'Instagram');
    const caption = String(payload.caption ?? '');

    const { data: createdContent } = await supabase
      .from('content_items')
      .insert({
        profile_id: approval.profile_id,
        product_id: payload.product_id ? String(payload.product_id) : null,
        title,
        channel,
        caption,
        status: 'draft',
      })
      .select('id')
      .single();

    await supabase.from('audit_logs').insert({
      profile_id: approval.profile_id,
      actor_type: 'ai',
      action: 'create_content_draft',
      entity_type: 'content_item',
      entity_id: createdContent?.id ?? null,
      before_json: null,
      after_json: { title, channel, status: 'draft' },
    });
  }

  const { data: approvedRow } = await supabase
    .from('approval_requests')
    .update({
      status: 'approved',
      approved_at: nowIso,
    })
    .eq('id', approval.id)
    .select('*')
    .single();

  return res.status(200).json({ approval: approvedRow });
}

export const approveRequestSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected']),
});