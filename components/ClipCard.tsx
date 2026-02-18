'use client';

import { useState } from 'react';
import Card from './ui/Card';
import Badge from './ui/Badge';
import { Clip } from '@/types';
import { formatDuration, getCategoryLabel, getCategoryColor } from '@/lib/utils';

interface ClipCardProps {
  clip: Clip;
  onPlay: (clip: Clip) => void;
}

export default function ClipCard({ clip, onPlay }: ClipCardProps) {
  const [copiedCaption, setCopiedCaption] = useState(false);

  async function copyCaption() {
    if (clip.caption_text) {
      await navigator.clipboard.writeText(clip.caption_text);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    }
  }

  async function downloadClip(format: 'vertical' | 'square' | 'landscape') {
    try {
      const res = await fetch(`/api/clips/${clip.id}`);
      const data = await res.json();

      const urlKey = `${format}_url`;
      const downloadUrl = data[urlKey];
      if (downloadUrl) {
        window.open(downloadUrl, '_blank');
      }
    } catch (err) {
      console.error('Download failed:', err);
    }
  }

  return (
    <Card className="overflow-hidden">
      {/* Thumbnail area */}
      <div
        className="relative aspect-[9/16] max-h-64 bg-gray-800 cursor-pointer group"
        onClick={() => onPlay(clip)}
      >
        {clip.thumbnail_path ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <svg
              className="w-12 h-12 text-white/70 group-hover:text-white group-hover:scale-110 transition-all"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg
              className="w-12 h-12 text-white/70 group-hover:text-white group-hover:scale-110 transition-all"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        )}

        {/* Duration overlay */}
        <div className="absolute bottom-2 right-2 bg-black/80 px-2 py-0.5 rounded text-xs text-white">
          {formatDuration(clip.duration)}
        </div>

        {/* Score overlay */}
        {clip.score && (
          <div className="absolute top-2 right-2 bg-black/80 px-2 py-0.5 rounded text-xs text-violet-400">
            Score: {Math.round(clip.score)}
          </div>
        )}
      </div>

      {/* Info area */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-white">
            Clip #{clip.clip_number}
          </span>
          {clip.category && (
            <Badge
              className={`${getCategoryColor(clip.category)} text-white`}
            >
              {getCategoryLabel(clip.category)}
            </Badge>
          )}
        </div>

        {clip.caption_text && (
          <p className="text-gray-400 text-sm line-clamp-2">
            {clip.caption_text}
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadClip('vertical')}
            className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors"
          >
            9:16
          </button>
          <button
            onClick={() => downloadClip('square')}
            className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors"
          >
            1:1
          </button>
          <button
            onClick={() => downloadClip('landscape')}
            className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors"
          >
            16:9
          </button>
          {clip.caption_text && (
            <button
              onClick={copyCaption}
              className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors ml-auto"
            >
              {copiedCaption ? 'Copied!' : 'Copy Caption'}
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
