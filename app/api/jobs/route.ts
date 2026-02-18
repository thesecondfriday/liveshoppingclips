import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { addStreamJob } from '@/lib/queue';
import { isValidUrl } from '@/lib/utils';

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

export async function POST(request: NextRequest) {
  try {
    const supabase = await getSupabase();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { url } = body;

    if (!url || !isValidUrl(url)) {
      return NextResponse.json(
        { error: 'Please provide a valid URL' },
        { status: 400 }
      );
    }

    // Check user's clips_remaining
    const { data: profile } = await supabase
      .from('profiles')
      .select('clips_remaining')
      .eq('id', user.id)
      .single();

    if (profile && profile.clips_remaining <= 0) {
      return NextResponse.json(
        { error: 'No clips remaining. Please upgrade your plan.' },
        { status: 403 }
      );
    }

    // Rate limiting: check concurrent jobs
    const { count } = await supabase
      .from('jobs')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .in('status', ['queued', 'downloading', 'transcribing', 'analyzing', 'cutting']);

    if (count !== null && count >= 3) {
      return NextResponse.json(
        { error: 'Maximum 3 concurrent jobs allowed. Please wait for existing jobs to complete.' },
        { status: 429 }
      );
    }

    // Create job record
    const { data: job, error: insertError } = await supabase
      .from('jobs')
      .insert({
        user_id: user.id,
        stream_url: url,
        status: 'queued',
        progress: 0,
      })
      .select()
      .single();

    if (insertError || !job) {
      console.error('Failed to create job:', insertError);
      return NextResponse.json(
        { error: 'Failed to create processing job' },
        { status: 500 }
      );
    }

    // Add to BullMQ queue
    try {
      await addStreamJob({
        jobId: job.id,
        userId: user.id,
        streamUrl: url,
      });
    } catch (queueError) {
      // If queue fails, still return the job — it can be retried
      console.error('Failed to add job to queue:', queueError);
    }

    return NextResponse.json({ jobId: job.id, status: 'queued' });
  } catch (error) {
    console.error('Error creating job:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
