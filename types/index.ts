export type JobStatus =
  | 'queued'
  | 'downloading'
  | 'transcribing'
  | 'analyzing'
  | 'cutting'
  | 'complete'
  | 'failed';

export type ClipStatus = 'processing' | 'ready' | 'published' | 'deleted';

export type ClipCategory =
  | 'sold_moment'
  | 'product_reveal'
  | 'bidding_war'
  | 'price_drop'
  | 'reaction'
  | 'general_highlight';

export type PlanTier = 'free' | 'starter' | 'growth' | 'pro';

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  plan: PlanTier;
  clips_remaining: number;
  created_at: string;
}

export interface TranscriptWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
  speaker?: number;
}

export interface TranscriptUtterance {
  speaker: number;
  start: number;
  end: number;
  transcript: string;
  words: TranscriptWord[];
}

export interface TranscriptData {
  words: TranscriptWord[];
  utterances: TranscriptUtterance[];
  full_text: string;
}

export interface AudioEnergyData {
  timestamps: number[];
  rms_levels: number[];
  normalized_levels: number[];
  peaks: number[];
}

export interface KeywordHit {
  keyword: string;
  timestamp: number;
  weight: number;
  category: string;
}

export interface SignalData {
  audio_energy: AudioEnergyData;
  keyword_hits: KeywordHit[];
  composite_scores: CompositeScore[];
}

export interface CompositeScore {
  timestamp: number;
  audio_energy_score: number;
  keyword_score: number;
  transcript_density_score: number;
  silence_transition_score: number;
  composite: number;
}

export interface CandidateMoment {
  index: number;
  start_time: number;
  end_time: number;
  peak_time: number;
  peak_score: number;
  avg_score: number;
  transcript_excerpt: string;
  scores: {
    audio_energy: number;
    keyword: number;
    transcript_density: number;
    silence_transition: number;
  };
}

export interface SelectedClip {
  candidate_index: number;
  start_time: number;
  end_time: number;
  category: ClipCategory;
  caption: string;
  reasoning: string;
}

export interface Job {
  id: string;
  user_id: string;
  stream_url: string;
  status: JobStatus;
  progress: number;
  error_message: string | null;
  raw_video_path: string | null;
  audio_path: string | null;
  transcript: TranscriptData | null;
  signal_data: SignalData | null;
  selected_moments: SelectedClip[] | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
}

export interface Clip {
  id: string;
  job_id: string;
  user_id: string;
  clip_number: number;
  start_time: number;
  end_time: number;
  duration: number;
  score: number | null;
  category: ClipCategory | null;
  caption_text: string | null;
  transcript_excerpt: string | null;
  video_path: string | null;
  video_path_square: string | null;
  video_path_landscape: string | null;
  thumbnail_path: string | null;
  srt_path: string | null;
  status: ClipStatus;
  published_to: string[];
  created_at: string;
}

export interface JobWithClips extends Job {
  clips: Clip[];
}
