// src/app/api/item/[id]/route.ts — endpoint autosave PATCH cho editor.
import { createClient } from '@/lib/supabase/server';
import { updateItem } from '@/lib/repo/item';
import { patchItemInput } from '@/lib/validators/item';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  const parsed = patchItemInput.safeParse(body);
  if (!parsed.success) return new Response('Bad Request', { status: 400 });

  const input = parsed.data;
  const patch: { title?: string; content?: string; plainText?: string } = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.content !== undefined) patch.content = input.content;
  if (input.plainText !== undefined) patch.plainText = input.plainText;

  try {
    await updateItem({
      id,
      userId: user.id,
      patch,
      reason: input.reason ?? 'Autosave',
      authorKind: 'USER',
      versionPolicy: input.forceVersion ? 'FORCE' : 'AUTO',
    });
    return Response.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return new Response(message, { status: 500 });
  }
}
