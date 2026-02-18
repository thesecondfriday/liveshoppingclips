'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import ClipCard from '@/components/ClipCard';
import ClipPlayer from '@/components/ClipPlayer';
import ProcessingStatus from '@/components/ProcessingStatus';
import Badge from '@/components/ui/Badge';
import { Job, Clip } from '@/types';

export default function ClipResultsPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingClip, setPlayingClip] = useState<Clip | null>(null);

  const fetchJob = useCallback(async () => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) return;
      const data = await res.json();
      setJob(data);
      if (data.clips) {
        setClips(data.clips);
      }
    } catch (err) {
      console.error('Failed to fetch job:', err);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchJob();

    // Poll while job is active
    const interval = setInterval(() => {
      fetchJob();
    }, 3000);

    return () => clearInterval(interval);
  }, [fetchJob]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-800 rounded w-48 animate-pulse" />
        <div className="h-4 bg-gray-800 rounded w-96 animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-8">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-gray-900 border border-gray-800 rounded-xl aspect-[9/16] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-400">Job not found.</p>
        <Link href="/dashboard" className="text-violet-400 hover:text-violet-300 text-sm mt-2 inline-block">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const isProcessing = !['complete', 'failed'].includes(job.status);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/dashboard"
          className="text-gray-500 hover:text-gray-300 text-sm mb-3 inline-flex items-center gap-1 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to dashboard
        </Link>

        <div className="flex items-start justify-between mt-2">
          <div>
            <h1 className="text-2xl font-bold text-white">
              {job.status === 'complete' ? 'Your Clips' : 'Processing Stream'}
            </h1>
            <p className="text-gray-500 text-sm mt-1 truncate max-w-lg">
              {job.stream_url}
            </p>
          </div>
          {job.status === 'failed' && (
            <Badge variant="error">Failed</Badge>
          )}
        </div>
      </div>

      {/* Processing state */}
      {isProcessing && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <ProcessingStatus status={job.status} progress={job.progress} />
        </div>
      )}

      {/* Error state */}
      {job.status === 'failed' && (
        <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-6">
          <p className="text-red-400 font-medium mb-1">Processing failed</p>
          <p className="text-red-400/70 text-sm">{job.error_message}</p>
        </div>
      )}

      {/* Clips grid */}
      {job.status === 'complete' && clips.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-gray-400 text-sm">
              {clips.length} clip{clips.length !== 1 ? 's' : ''} generated
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {clips.map((clip) => (
              <ClipCard
                key={clip.id}
                clip={clip}
                onPlay={setPlayingClip}
              />
            ))}
          </div>
        </>
      )}

      {/* Complete but no clips */}
      {job.status === 'complete' && clips.length === 0 && (
        <div className="text-center py-12 bg-gray-900 border border-gray-800 rounded-xl">
          <p className="text-gray-400">
            No clips were generated for this stream.
          </p>
        </div>
      )}

      {/* Video player modal */}
      {playingClip && (
        <ClipPlayer
          clip={playingClip}
          onClose={() => setPlayingClip(null)}
        />
      )}
    </div>
  );
}
