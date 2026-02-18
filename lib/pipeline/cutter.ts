import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { uploadFile } from '../storage';
import { createServiceClient } from '../db';
import { SelectedClip } from '../../types';

const WORK_DIR = '/tmp/clip-engine';

interface CutResult {
  clipNumber: number;
  verticalPath: string;
  squarePath: string;
  landscapePath: string;
  thumbnailPath: string;
  duration: number;
}

export async function cutClips(
  jobId: string,
  videoPath: string,
  selectedClips: SelectedClip[]
): Promise<CutResult[]> {
  const supabase = createServiceClient();

  await supabase
    .from('jobs')
    .update({ status: 'cutting', progress: 68 })
    .eq('id', jobId);

  const outputDir = path.join(WORK_DIR, jobId, 'clips');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const results: CutResult[] = [];

  for (let i = 0; i < selectedClips.length; i++) {
    const clip = selectedClips[i];
    const clipNum = i + 1;
    const clipDir = path.join(outputDir, `clip_${clipNum}`);
    fs.mkdirSync(clipDir, { recursive: true });

    console.log(
      `[${jobId}] Cutting clip ${clipNum}/${selectedClips.length} (${clip.start_time}s - ${clip.end_time}s)...`
    );

    const duration = clip.end_time - clip.start_time;
    const verticalFile = path.join(clipDir, 'vertical.mp4');
    const squareFile = path.join(clipDir, 'square.mp4');
    const landscapeFile = path.join(clipDir, 'landscape.mp4');
    const thumbnailFile = path.join(clipDir, 'thumbnail.jpg');

    try {
      // Vertical (9:16) — center crop
      execSync(
        `ffmpeg -i "${videoPath}" -ss ${clip.start_time} -to ${clip.end_time} ` +
          `-vf "crop=ih*9/16:ih,scale=1080:1920" -c:v libx264 -preset fast -c:a aac -y "${verticalFile}"`,
        { timeout: 120000, stdio: 'pipe' }
      );

      // Square (1:1) — center crop
      execSync(
        `ffmpeg -i "${videoPath}" -ss ${clip.start_time} -to ${clip.end_time} ` +
          `-vf "crop=min(iw\\,ih):min(iw\\,ih),scale=1080:1080" -c:v libx264 -preset fast -c:a aac -y "${squareFile}"`,
        { timeout: 120000, stdio: 'pipe' }
      );

      // Landscape (original aspect ratio)
      execSync(
        `ffmpeg -i "${videoPath}" -ss ${clip.start_time} -to ${clip.end_time} ` +
          `-c:v libx264 -preset fast -c:a aac -y "${landscapeFile}"`,
        { timeout: 120000, stdio: 'pipe' }
      );

      // Normalize audio on each version
      for (const file of [verticalFile, squareFile, landscapeFile]) {
        const normalizedFile = file.replace('.mp4', '_norm.mp4');
        try {
          execSync(
            `ffmpeg -i "${file}" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:v copy -y "${normalizedFile}"`,
            { timeout: 60000, stdio: 'pipe' }
          );
          fs.renameSync(normalizedFile, file);
        } catch {
          console.warn(`[${jobId}] Audio normalization failed for ${file}, using original`);
        }
      }

      // Generate thumbnail from midpoint
      const midpoint = clip.start_time + duration / 2;
      execSync(
        `ffmpeg -i "${videoPath}" -ss ${midpoint} -vframes 1 -q:v 2 -y "${thumbnailFile}"`,
        { timeout: 30000, stdio: 'pipe' }
      );

      // Upload all files to storage
      const storageBase = `clips/${jobId}/${clipNum}`;
      await uploadFile(verticalFile, `${storageBase}/vertical.mp4`);
      await uploadFile(squareFile, `${storageBase}/square.mp4`);
      await uploadFile(landscapeFile, `${storageBase}/landscape.mp4`);
      await uploadFile(thumbnailFile, `${storageBase}/thumbnail.jpg`);

      results.push({
        clipNumber: clipNum,
        verticalPath: `${storageBase}/vertical.mp4`,
        squarePath: `${storageBase}/square.mp4`,
        landscapePath: `${storageBase}/landscape.mp4`,
        thumbnailPath: `${storageBase}/thumbnail.jpg`,
        duration,
      });
    } catch (error) {
      console.error(`[${jobId}] Error cutting clip ${clipNum}:`, error);
      // Continue with remaining clips
    }

    // Update progress
    const progressPercent = 68 + Math.round((i / selectedClips.length) * 25);
    await supabase
      .from('jobs')
      .update({ progress: progressPercent })
      .eq('id', jobId);
  }

  console.log(`[${jobId}] Clip cutting complete: ${results.length} clips generated`);
  return results;
}
