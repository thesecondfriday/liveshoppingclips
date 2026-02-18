import { execSync } from 'child_process';
import { createServiceClient } from '../db';
import { AudioEnergyData } from '../../types';

export async function analyzeAudioEnergy(
  jobId: string,
  audioPath: string
): Promise<AudioEnergyData> {
  const supabase = createServiceClient();

  await supabase
    .from('jobs')
    .update({ progress: 46 })
    .eq('id', jobId);

  console.log(`[${jobId}] Analyzing audio energy levels...`);

  // Use FFmpeg to extract RMS levels at regular intervals
  const output = execSync(
    `ffmpeg -i "${audioPath}" -af astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level -f null - 2>&1`,
    { timeout: 300000, maxBuffer: 50 * 1024 * 1024 }
  ).toString();

  // Parse the output to extract RMS levels
  const rmsPattern = /lavfi\.astats\.Overall\.RMS_level=(-?[\d.]+)/g;
  const timestamps: number[] = [];
  const rms_levels: number[] = [];
  let match;
  let index = 0;

  while ((match = rmsPattern.exec(output)) !== null) {
    const rmsLevel = parseFloat(match[1]);
    // Each measurement is approximately 0.5 seconds apart (based on reset=1 which is per frame)
    // We'll approximate based on index
    timestamps.push(index * 0.5);
    rms_levels.push(isFinite(rmsLevel) ? rmsLevel : -100);
    index++;
  }

  if (rms_levels.length === 0) {
    console.warn(`[${jobId}] No RMS data extracted, using fallback`);
    return {
      timestamps: [0],
      rms_levels: [0],
      normalized_levels: [0],
      peaks: [],
    };
  }

  // Normalize levels to 0-100 scale
  // RMS levels are typically negative dB values (-inf to 0)
  // Typical speech is around -20 to -10 dB
  const minLevel = Math.max(Math.min(...rms_levels.filter(isFinite)), -80);
  const maxLevel = Math.max(...rms_levels.filter(isFinite));
  const range = maxLevel - minLevel || 1;

  const normalized_levels = rms_levels.map((level) => {
    if (!isFinite(level) || level <= -80) return 0;
    return Math.max(0, Math.min(100, ((level - minLevel) / range) * 100));
  });

  // Calculate rolling average with 3-second window (6 samples at 0.5s intervals)
  const windowSize = 6;
  const rollingAvg: number[] = [];
  for (let i = 0; i < normalized_levels.length; i++) {
    const start = Math.max(0, i - Math.floor(windowSize / 2));
    const end = Math.min(normalized_levels.length, i + Math.ceil(windowSize / 2));
    const window = normalized_levels.slice(start, end);
    const avg = window.reduce((sum, v) => sum + v, 0) / window.length;
    rollingAvg.push(avg);
  }

  // Identify peaks where level exceeds 1.5x the rolling average
  const peaks: number[] = [];
  for (let i = 0; i < normalized_levels.length; i++) {
    if (normalized_levels[i] > rollingAvg[i] * 1.5 && normalized_levels[i] > 30) {
      peaks.push(timestamps[i]);
    }
  }

  const energyData: AudioEnergyData = {
    timestamps,
    rms_levels,
    normalized_levels,
    peaks,
  };

  await supabase
    .from('jobs')
    .update({ progress: 48 })
    .eq('id', jobId);

  console.log(
    `[${jobId}] Audio energy analysis complete: ${rms_levels.length} samples, ${peaks.length} peaks`
  );

  return energyData;
}
