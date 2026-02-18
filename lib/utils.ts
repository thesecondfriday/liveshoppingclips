import { type ClassValue, clsx } from 'clsx';

// Simple cn helper without tailwind-merge for now
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function getJobProgressLabel(status: string): string {
  const labels: Record<string, string> = {
    queued: 'Waiting in queue...',
    downloading: 'Downloading stream...',
    transcribing: 'Transcribing audio...',
    analyzing: 'Analyzing moments...',
    cutting: 'Generating clips...',
    complete: 'Complete!',
    failed: 'Failed',
  };
  return labels[status] || 'Processing...';
}

export function getJobProgressPercent(status: string, progress: number): number {
  const basePercent: Record<string, number> = {
    queued: 0,
    downloading: 10,
    transcribing: 30,
    analyzing: 50,
    cutting: 70,
    complete: 100,
    failed: 0,
  };
  return Math.max(basePercent[status] || 0, progress);
}

export function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    sold_moment: 'bg-red-500',
    product_reveal: 'bg-purple-500',
    bidding_war: 'bg-orange-500',
    price_drop: 'bg-green-500',
    reaction: 'bg-yellow-500',
    general_highlight: 'bg-blue-500',
  };
  return colors[category] || 'bg-gray-500';
}

export function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    sold_moment: 'Sold!',
    product_reveal: 'Product Reveal',
    bidding_war: 'Bidding War',
    price_drop: 'Price Drop',
    reaction: 'Reaction',
    general_highlight: 'Highlight',
  };
  return labels[category] || category;
}
