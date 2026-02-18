import { createServiceClient } from '../db';
import {
  TranscriptData,
  AudioEnergyData,
  KeywordHit,
  CompositeScore,
  CandidateMoment,
  SignalData,
} from '../../types';

// Keyword categories with weights
const KEYWORD_PATTERNS: Array<{
  pattern: RegExp;
  weight: number;
  category: string;
}> = [
  // Sold/Sale triggers (weight 10)
  { pattern: /\bsold\b/i, weight: 10, category: 'sale' },
  { pattern: /\bgoing once\b/i, weight: 10, category: 'sale' },
  { pattern: /\bgoing twice\b/i, weight: 10, category: 'sale' },
  { pattern: /\bfinal call\b/i, weight: 10, category: 'sale' },
  { pattern: /\blast chance\b/i, weight: 10, category: 'sale' },
  // Product excitement (weight 7)
  { pattern: /\blook at this\b/i, weight: 7, category: 'excitement' },
  { pattern: /\bcheck this out\b/i, weight: 7, category: 'excitement' },
  { pattern: /\boh my god\b/i, weight: 7, category: 'excitement' },
  { pattern: /\bwow\b/i, weight: 7, category: 'excitement' },
  { pattern: /\bamazing\b/i, weight: 7, category: 'excitement' },
  { pattern: /\bbeautiful\b/i, weight: 7, category: 'excitement' },
  { pattern: /\brare\b/i, weight: 7, category: 'excitement' },
  { pattern: /\bone of a kind\b/i, weight: 7, category: 'excitement' },
  { pattern: /\bvintage\b/i, weight: 7, category: 'excitement' },
  // Price triggers (weight 8)
  { pattern: /\bprice drop\b/i, weight: 8, category: 'price' },
  { pattern: /\bstarting at\b/i, weight: 8, category: 'price' },
  { pattern: /\bretail is\b/i, weight: 8, category: 'price' },
  { pattern: /\bvalue\b/i, weight: 8, category: 'price' },
  { pattern: /\bdeal\b/i, weight: 8, category: 'price' },
  { pattern: /\bsteal\b/i, weight: 8, category: 'price' },
  { pattern: /\bdiscount\b/i, weight: 8, category: 'price' },
  // Urgency (weight 6)
  { pattern: /\bhurry\b/i, weight: 6, category: 'urgency' },
  { pattern: /\balmost gone\b/i, weight: 6, category: 'urgency' },
  { pattern: /\bonly one left\b/i, weight: 6, category: 'urgency' },
  { pattern: /\blimited\b/i, weight: 6, category: 'urgency' },
  { pattern: /\brunning out\b/i, weight: 6, category: 'urgency' },
  // Engagement (weight 5)
  { pattern: /\bwhat do you think\b/i, weight: 5, category: 'engagement' },
  { pattern: /\bcomment below\b/i, weight: 5, category: 'engagement' },
  { pattern: /\bwho wants this\b/i, weight: 5, category: 'engagement' },
  { pattern: /\bdrop a\b/i, weight: 5, category: 'engagement' },
  { pattern: /\btype\b/i, weight: 5, category: 'engagement' },
];

export function detectKeywords(transcript: TranscriptData): KeywordHit[] {
  const hits: KeywordHit[] = [];

  for (const word of transcript.words) {
    // Build context: this word + surrounding words for phrase matching
    const wordIdx = transcript.words.indexOf(word);
    const contextWords = transcript.words.slice(
      Math.max(0, wordIdx - 3),
      Math.min(transcript.words.length, wordIdx + 4)
    );
    const contextPhrase = contextWords.map((w) => w.word).join(' ');

    for (const pattern of KEYWORD_PATTERNS) {
      if (pattern.pattern.test(contextPhrase)) {
        // Avoid duplicate hits for the same phrase at the same timestamp
        const existingHit = hits.find(
          (h) =>
            h.keyword === pattern.pattern.source &&
            Math.abs(h.timestamp - word.start) < 2
        );
        if (!existingHit) {
          hits.push({
            keyword: pattern.pattern.source,
            timestamp: word.start,
            weight: pattern.weight,
            category: pattern.category,
          });
        }
      }
    }
  }

  return hits;
}

export function calculateCompositeScores(
  transcript: TranscriptData,
  audioEnergy: AudioEnergyData,
  keywordHits: KeywordHit[],
  totalDuration: number
): CompositeScore[] {
  const scores: CompositeScore[] = [];

  // Process in 1-second windows
  for (let t = 0; t < totalDuration; t++) {
    // Audio energy score (0-100): get the normalized energy level for this second
    const energyIdx = Math.floor(t / 0.5); // energy sampled at 0.5s intervals
    const energyLevel =
      energyIdx < audioEnergy.normalized_levels.length
        ? audioEnergy.normalized_levels[energyIdx]
        : 0;

    // Keyword score (0-100): sum of keyword weights within 5s window
    const nearbyKeywords = keywordHits.filter(
      (h) => Math.abs(h.timestamp - t) < 2.5
    );
    const keywordWeightSum = nearbyKeywords.reduce((sum, h) => sum + h.weight, 0);
    const keywordScore = Math.min(100, keywordWeightSum * 5); // scale up

    // Transcript density (0-100): words per second in this region (3s window)
    const wordsInWindow = transcript.words.filter(
      (w) => w.start >= t - 1.5 && w.start <= t + 1.5
    );
    const wordsPerSecond = wordsInWindow.length / 3;
    // Normal speech is ~2-3 wps, fast selling might be 4-5
    const densityScore = Math.min(100, (wordsPerSecond / 5) * 100);

    // Silence-to-speech transition (0-100)
    const recentWords = transcript.words.filter(
      (w) => w.start >= t - 3 && w.start <= t
    );
    const precedingWords = transcript.words.filter(
      (w) => w.start >= t - 6 && w.start <= t - 3
    );
    const transitionScore =
      recentWords.length > 3 && precedingWords.length < 2 ? 80 : 0;

    // Composite: weighted average
    const composite =
      energyLevel * 0.3 +
      keywordScore * 0.35 +
      densityScore * 0.2 +
      transitionScore * 0.15;

    scores.push({
      timestamp: t,
      audio_energy_score: Math.round(energyLevel * 100) / 100,
      keyword_score: Math.round(keywordScore * 100) / 100,
      transcript_density_score: Math.round(densityScore * 100) / 100,
      silence_transition_score: transitionScore,
      composite: Math.round(composite * 100) / 100,
    });
  }

  // Apply smoothing: rolling average over 3-second window
  const smoothed: CompositeScore[] = scores.map((score, i) => {
    const start = Math.max(0, i - 1);
    const end = Math.min(scores.length, i + 2);
    const window = scores.slice(start, end);
    const avgComposite =
      window.reduce((sum, s) => sum + s.composite, 0) / window.length;

    return {
      ...score,
      composite: Math.round(avgComposite * 100) / 100,
    };
  });

  return smoothed;
}

export function identifyCandidateMoments(
  compositeScores: CompositeScore[],
  transcript: TranscriptData,
  threshold: number = 60
): CandidateMoment[] {
  // Find contiguous regions above threshold
  const regions: Array<{ start: number; end: number; scores: CompositeScore[] }> = [];
  let currentRegion: CompositeScore[] = [];

  for (const score of compositeScores) {
    if (score.composite >= threshold) {
      currentRegion.push(score);
    } else if (currentRegion.length > 0) {
      regions.push({
        start: currentRegion[0].timestamp,
        end: currentRegion[currentRegion.length - 1].timestamp,
        scores: [...currentRegion],
      });
      currentRegion = [];
    }
  }
  if (currentRegion.length > 0) {
    regions.push({
      start: currentRegion[0].timestamp,
      end: currentRegion[currentRegion.length - 1].timestamp,
      scores: [...currentRegion],
    });
  }

  // Merge regions that are within 8 seconds of each other
  const merged: typeof regions = [];
  for (const region of regions) {
    if (
      merged.length > 0 &&
      region.start - merged[merged.length - 1].end <= 8
    ) {
      merged[merged.length - 1].end = region.end;
      merged[merged.length - 1].scores.push(...region.scores);
    } else {
      merged.push({ ...region });
    }
  }

  // Convert to candidate moments
  const candidates: CandidateMoment[] = merged.map((region, index) => {
    const peakScore = region.scores.reduce(
      (max, s) => (s.composite > max.composite ? s : max),
      region.scores[0]
    );

    const avgScore =
      region.scores.reduce((sum, s) => sum + s.composite, 0) /
      region.scores.length;

    // Get transcript excerpt (30 seconds around peak)
    const excerptStart = peakScore.timestamp - 15;
    const excerptEnd = peakScore.timestamp + 15;
    const excerptWords = transcript.words.filter(
      (w) => w.start >= excerptStart && w.start <= excerptEnd
    );
    const transcriptExcerpt = excerptWords.map((w) => w.word).join(' ');

    return {
      index,
      start_time: region.start,
      end_time: region.end,
      peak_time: peakScore.timestamp,
      peak_score: peakScore.composite,
      avg_score: Math.round(avgScore * 100) / 100,
      transcript_excerpt: transcriptExcerpt,
      scores: {
        audio_energy: peakScore.audio_energy_score,
        keyword: peakScore.keyword_score,
        transcript_density: peakScore.transcript_density_score,
        silence_transition: peakScore.silence_transition_score,
      },
    };
  });

  // Sort by peak score descending
  candidates.sort((a, b) => b.peak_score - a.peak_score);

  return candidates;
}

export async function runScoring(
  jobId: string,
  transcript: TranscriptData,
  audioEnergy: AudioEnergyData,
  totalDuration: number
): Promise<{ signalData: SignalData; candidates: CandidateMoment[] }> {
  const supabase = createServiceClient();

  await supabase
    .from('jobs')
    .update({ status: 'analyzing', progress: 50 })
    .eq('id', jobId);

  console.log(`[${jobId}] Running keyword detection...`);
  const keywordHits = detectKeywords(transcript);
  console.log(`[${jobId}] Found ${keywordHits.length} keyword hits`);

  console.log(`[${jobId}] Calculating composite scores...`);
  const compositeScores = calculateCompositeScores(
    transcript,
    audioEnergy,
    keywordHits,
    totalDuration
  );

  console.log(`[${jobId}] Identifying candidate moments...`);
  let candidates = identifyCandidateMoments(compositeScores, transcript);

  // If no candidates with default threshold, lower it
  if (candidates.length === 0) {
    console.log(`[${jobId}] No candidates at threshold 60, trying 40...`);
    candidates = identifyCandidateMoments(compositeScores, transcript, 40);
  }

  // If still no candidates, take top scoring regions regardless
  if (candidates.length === 0) {
    console.log(`[${jobId}] No candidates at threshold 40, taking top regions...`);
    candidates = identifyCandidateMoments(compositeScores, transcript, 20);
  }

  // Limit to top 30
  candidates = candidates.slice(0, 30);

  const signalData: SignalData = {
    audio_energy: audioEnergy,
    keyword_hits: keywordHits,
    composite_scores: compositeScores,
  };

  // Store signal data on job
  await supabase
    .from('jobs')
    .update({
      signal_data: signalData as unknown as Record<string, unknown>,
      progress: 55,
    })
    .eq('id', jobId);

  console.log(`[${jobId}] Scoring complete: ${candidates.length} candidates`);

  return { signalData, candidates };
}
