'use client';

import { useEffect, useState, useCallback } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import SubmitStream from '@/components/SubmitStream';
import JobCard from '@/components/JobCard';
import { Job } from '@/types';

export default function DashboardPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = useCallback(async () => {
    const supabase = createSupabaseBrowser();
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setJobs(data as Job[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchJobs();

    // Poll every 3 seconds for active jobs
    const interval = setInterval(() => {
      fetchJobs();
    }, 3000);

    return () => clearInterval(interval);
  }, [fetchJobs]);

  const hasActiveJobs = jobs.some(
    (j) => !['complete', 'failed'].includes(j.status)
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Dashboard</h1>
        <p className="text-gray-400">
          Submit a stream URL to generate clips, or check on existing jobs.
        </p>
      </div>

      <SubmitStream />

      {/* Jobs List */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">
          Your Jobs
          {hasActiveJobs && (
            <span className="ml-2 inline-flex items-center gap-1">
              <div className="w-2 h-2 bg-violet-500 rounded-full animate-pulse" />
              <span className="text-sm text-gray-500 font-normal">
                Processing
              </span>
            </span>
          )}
        </h2>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-gray-900 border border-gray-800 rounded-xl p-5 animate-pulse"
              >
                <div className="h-4 bg-gray-800 rounded w-3/4 mb-3" />
                <div className="h-3 bg-gray-800 rounded w-1/4" />
              </div>
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-12 bg-gray-900 border border-gray-800 rounded-xl">
            <p className="text-gray-500">
              No jobs yet. Paste a stream URL above to get started!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
