import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

function detectMime(buf: Uint8Array): string | null {
  if (buf.length < 4) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  // GIF: 47 49 46 38
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  // WebP: RIFF????WEBP (bytes 0-3 = RIFF, bytes 8-11 = WEBP)
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return 'image/webp';
  // PDF: %PDF
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return 'application/pdf';
  return null;
}

async function sha256hex(data: ArrayBuffer): Promise<string> {
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  const headers = { 'Content-Type': 'application/json' };

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1. Verify JWT → userId
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authErr } = await userClient.auth.getUser();
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers });
  }
  const userId = user.id;

  // 2. Parse multipart
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid form data' }), { status: 400, headers });
  }
  const fileEntry = formData.get('file');
  const itemId = formData.get('itemId');
  if (!fileEntry || !(fileEntry instanceof File) || !itemId || typeof itemId !== 'string') {
    return new Response(JSON.stringify({ error: 'Missing file or itemId' }), { status: 400, headers });
  }

  // 3. Read bytes
  const arrayBuf = await fileEntry.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);

  // 4. Size check
  if (bytes.length > MAX_BYTES) {
    return new Response(JSON.stringify({ error: 'File too large' }), { status: 413, headers });
  }

  // 5. Magic bytes MIME detection
  const trueMime = detectMime(bytes);
  if (!trueMime || !ALLOWED_MIME.includes(trueMime)) {
    return new Response(JSON.stringify({ error: 'Unsupported media type' }), { status: 415, headers });
  }

  // 6. sha256
  const hash = await sha256hex(arrayBuf);

  // 7. storageKey
  const storageKey = `${userId}/${hash}`;

  // 8. Upload to Storage (skip if exists)
  const serviceClient = createClient(supabaseUrl, serviceKey);
  const { data: existing } = await serviceClient.storage.from('uploads').list(userId, {
    search: hash,
    limit: 1,
  });
  if (!existing || existing.length === 0) {
    const { error: uploadErr } = await serviceClient.storage
      .from('uploads')
      .upload(storageKey, arrayBuf, { contentType: trueMime, upsert: false });
    if (uploadErr) {
      return new Response(JSON.stringify({ error: 'Storage error' }), { status: 507, headers });
    }
  }

  // 9. createAttachment via service-role REST
  const kind = trueMime.startsWith('image/') ? 'IMAGE' : 'FILE';
  const { data: attachRow, error: dbErr } = await serviceClient
    .from('Attachment')
    .upsert(
      {
        userId,
        itemId,
        kind,
        mime: trueMime,
        bytes: bytes.length,
        sha256: hash,
        filename: fileEntry.name,
        storageKey,
      },
      { onConflict: 'itemId,sha256', ignoreDuplicates: false },
    )
    .select('id')
    .single();

  if (dbErr || !attachRow) {
    return new Response(JSON.stringify({ error: 'DB error' }), { status: 507, headers });
  }

  // 10. Signed URL
  const { data: signedData, error: signErr } = await serviceClient.storage
    .from('uploads')
    .createSignedUrl(storageKey, 3600, {
      download: fileEntry.name,
    });
  if (signErr || !signedData) {
    return new Response(JSON.stringify({ error: 'Signed URL error' }), { status: 507, headers });
  }

  // 11. Return
  return new Response(
    JSON.stringify({ url: signedData.signedUrl, attachmentId: attachRow.id }),
    { status: 200, headers },
  );
});
