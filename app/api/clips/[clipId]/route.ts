import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSignedUrl } from '@/lib/storage';

async function getSupabase() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server component context
          }
        },
      },
    }
  );
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clipId: string }> }
) {
  try {
    const { clipId } = await params;
    const supabase = await getSupabase();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: clip, error: clipError } = await supabase
      .from('clips')
      .select('*')
      .eq('id', clipId)
      .eq('user_id', user.id)
      .single();

    if (clipError || !clip) {
      return NextResponse.json({ error: 'Clip not found' }, { status: 404 });
    }

    // Generate signed URLs for each video format
    const urls: Record<string, string | null> = {
      vertical_url: null,
      square_url: null,
      landscape_url: null,
      thumbnail_url: null,
      srt_url: null,
    };

    if (clip.video_path) {
      urls.vertical_url = await getSignedUrl(clip.video_path);
    }
    if (clip.video_path_square) {
      urls.square_url = await getSignedUrl(clip.video_path_square);
    }
    if (clip.video_path_landscape) {
      urls.landscape_url = await getSignedUrl(clip.video_path_landscape);
    }
    if (clip.thumbnail_path) {
      urls.thumbnail_url = await getSignedUrl(clip.thumbnail_path);
    }
    if (clip.srt_path) {
      urls.srt_url = await getSignedUrl(clip.srt_path);
    }

    return NextResponse.json({ ...clip, ...urls });
  } catch (error) {
    console.error('Error fetching clip:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ clipId: string }> }
) {
  try {
    const { clipId } = await params;
    const supabase = await getSupabase();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { error } = await supabase
      .from('clips')
      .update({ status: 'deleted' })
      .eq('id', clipId)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: 'Failed to delete clip' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting clip:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
