'use client';

import { useEffect, useState } from 'react';
import { Clip } from '@/types';

interface ClipPlayerProps {
  clip: Clip;
  onClose: () => void;
}

export default function ClipPlayer({ clip, onClose }: ClipPlayerProps) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchUrl() {
      try {
        const res = await fetch(`/api/clips/${clip.id}`);
        const data = await res.json();
        setVideoUrl(data.vertical_url || data.landscape_url);
      } catch (err) {
        console.error('Failed to load clip:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchUrl();
  }, [clip.id]);

  // Close on escape key
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-md w-full max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute -top-10 right-0 text-white/70 hover:text-white text-sm"
        >
          Close (Esc)
        </button>

        {loading ? (
          <div className="aspect-[9/16] bg-gray-900 rounded-xl flex items-center justify-center">
            <svg
              className="animate-spin h-8 w-8 text-violet-500"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          </div>
        ) : videoUrl ? (
          <video
            src={videoUrl}
            controls
            autoPlay
            className="w-full rounded-xl"
            style={{ maxHeight: '80vh' }}
          />
        ) : (
          <div className="aspect-[9/16] bg-gray-900 rounded-xl flex items-center justify-center text-gray-400">
            Failed to load video
          </div>
        )}

        {clip.caption_text && (
          <p className="text-gray-300 text-sm mt-3 text-center">
            {clip.caption_text}
          </p>
        )}
      </div>
    </div>
  );
}
