import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleRouteError, requireUser } from '@/lib/api';
import { generateSuggestions } from '@/lib/suggestions';

const bodySchema = z.object({
  last_user_message: z.string().trim().min(1).max(8_000),
  last_assistant_message: z.string().max(32_000).optional(),
  has_files: z.boolean().optional(),
  file_names: z.array(z.string().max(200)).max(10).optional()
});

export async function POST(request: Request) {
  const { supabase, user, errorResponse } = await requireUser();
  if (!user) return errorResponse;

  try {
    const body = bodySchema.parse(await request.json());

    const [{ count: providerCount }, { count: agentCount }] = await Promise.all([
      supabase.from('providers').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('is_enabled', true),
      supabase.from('agents').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
    ]);

    const suggestions = generateSuggestions({
      lastUserMessage: body.last_user_message,
      lastAssistantMessage: body.last_assistant_message,
      hasFiles: body.has_files ?? false,
      hasAgents: (agentCount ?? 0) > 0,
      hasEnabledProviders: (providerCount ?? 0) > 0,
      fileNames: body.file_names
    });

    return NextResponse.json({ suggestions });
  } catch (err) {
    return handleRouteError(err);
  }
}
