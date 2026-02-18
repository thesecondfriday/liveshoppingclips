import { execSync, exec } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { uploadFile } from '../storage';
import { createServiceClient } from '../db';

const WORK_DIR = '/tmp/clip-engine';

function ensureWorkDir(jobId: string): string {
  const dir = path.join(WORK_DIR, jobId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

async function updateJobProgress(jobId: string, progress: number) {
  const supabase = createServiceClient();
  await supabase
    .from('jobs')
    .update({ status: 'downloading', progress })
    .eq('id', jobId);
}

export async function downloadStream(
  jobId: string,
  streamUrl: string
): Promise<{ videoPath: string; audioPath: string; audioPathHQ: string }> {
  const workDir = ensureWorkDir(jobId);
  const videoPath = path.join(workDir, 'source.mp4');
  const audioPath = path.join(workDir, 'audio_16k.wav');
  const audioPathHQ = path.join(workDir, 'audio_hq.wav');

  await updateJobProgress(jobId, 5);

  // Try yt-dlp first
  try {
    console.log(`[${jobId}] Downloading with yt-dlp: ${streamUrl}`);
    execSync(
      `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" --merge-output-format mp4 -o "${videoPath}" "${streamUrl}"`,
      { timeout: 600000, stdio: 'pipe' }
    );
  } catch (ytdlpError) {
    console.log(`[${jobId}] yt-dlp failed, trying direct download...`);
    // Fallback: direct HTTP download
    try {
      execSync(
        `curl -L -o "${videoPath}" "${streamUrl}"`,
        { timeout: 600000, stdio: 'pipe' }
      );
    } catch (curlError) {
      throw new Error(`Failed to download stream: both yt-dlp and direct download failed`);
    }
  }

  if (!fs.existsSync(videoPath)) {
    throw new Error('Download completed but video file not found');
  }

  await updateJobProgress(jobId, 15);

  // Extract 16kHz mono audio for transcription
  console.log(`[${jobId}] Extracting 16kHz mono audio for transcription...`);
  execSync(
    `ffmpeg -i "${videoPath}" -vn -acodec pcm_s16le -ar 16000 -ac 1 "${audioPath}" -y`,
    { timeout: 300000, stdio: 'pipe' }
  );

  await updateJobProgress(jobId, 20);

  // Extract HQ audio for energy analysis
  console.log(`[${jobId}] Extracting HQ audio for energy analysis...`);
  execSync(
    `ffmpeg -i "${videoPath}" -vn -acodec pcm_s16le "${audioPathHQ}" -y`,
    { timeout: 300000, stdio: 'pipe' }
  );

  await updateJobProgress(jobId, 25);

  // Upload raw video to storage
  console.log(`[${jobId}] Uploading raw video to storage...`);
  const storagePath = await uploadFile(videoPath, `raw-streams/${jobId}/source.mp4`);

  // Update job with paths
  const supabase = createServiceClient();
  await supabase
    .from('jobs')
    .update({
      raw_video_path: storagePath,
      audio_path: `raw-streams/${jobId}/audio_16k.wav`,
      progress: 28,
    })
    .eq('id', jobId);

  // Extract video metadata
  try {
    const probeOutput = execSync(
      `ffprobe -v quiet -print_format json -show_format -show_streams "${videoPath}"`,
      { timeout: 30000 }
    ).toString();
    const probe = JSON.parse(probeOutput);
    const duration = parseFloat(probe.format?.duration || '0');
    const videoStream = probe.streams?.find((s: { codec_type: string }) => s.codec_type === 'video');

    await supabase
      .from('jobs')
      .update({
        metadata: {
          duration,
          width: videoStream?.width,
          height: videoStream?.height,
          codec: videoStream?.codec_name,
          size_bytes: parseInt(probe.format?.size || '0'),
        },
      })
      .eq('id', jobId);
  } catch {
    console.warn(`[${jobId}] Could not extract video metadata`);
  }

  return { videoPath, audioPath, audioPathHQ };
}

export function cleanupWorkDir(jobId: string) {
  const dir = path.join(WORK_DIR, jobId);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
