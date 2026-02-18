'use client';

import ProgressBar from './ui/ProgressBar';
import { getJobProgressLabel, getJobProgressPercent } from '@/lib/utils';

interface ProcessingStatusProps {
  status: string;
  progress: number;
}

export default function ProcessingStatus({
  status,
  progress,
}: ProcessingStatusProps) {
  const label = getJobProgressLabel(status);
  const percent = getJobProgressPercent(status, progress);
  const isActive = !['complete', 'failed'].includes(status);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-300">{label}</span>
        {isActive && (
          <span className="text-xs text-gray-500">{Math.round(percent)}%</span>
        )}
      </div>
      <ProgressBar value={percent} />
      {isActive && (
        <div className="flex items-center gap-2 mt-1">
          <div className="w-2 h-2 bg-violet-500 rounded-full animate-pulse" />
          <span className="text-xs text-gray-500">Processing...</span>
        </div>
      )}
    </div>
  );
}
