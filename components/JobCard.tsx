'use client';

import Link from 'next/link';
import Card from './ui/Card';
import Badge from './ui/Badge';
import ProcessingStatus from './ProcessingStatus';
import { Job } from '@/types';

interface JobCardProps {
  job: Job;
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'complete':
      return <Badge variant="success">Complete</Badge>;
    case 'failed':
      return <Badge variant="error">Failed</Badge>;
    case 'queued':
      return <Badge variant="default">Queued</Badge>;
    default:
      return <Badge variant="info">Processing</Badge>;
  }
}

export default function JobCard({ job }: JobCardProps) {
  const isActive = !['complete', 'failed'].includes(job.status);
  const date = new Date(job.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Card className="p-5 hover:border-gray-700 transition-colors">
      <Link href={`/dashboard/clips/${job.id}`} className="block">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <p className="text-white font-medium truncate">
              {job.stream_url}
            </p>
            <p className="text-gray-500 text-sm mt-0.5">{date}</p>
          </div>
          <div className="ml-3">{getStatusBadge(job.status)}</div>
        </div>

        {isActive && (
          <ProcessingStatus status={job.status} progress={job.progress} />
        )}

        {job.status === 'complete' && (
          <p className="text-gray-400 text-sm">
            Click to view generated clips
          </p>
        )}

        {job.status === 'failed' && job.error_message && (
          <p className="text-red-400 text-sm truncate">
            {job.error_message}
          </p>
        )}
      </Link>
    </Card>
  );
}
