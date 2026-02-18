import * as fs from 'fs';
import * as path from 'path';
import { uploadFile } from '../storage';
import { TranscriptData, SelectedClip } from '../../types';

function formatSrtTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
}

export async function generateCaptions(
  jobId: string,
  transcript: TranscriptData,
  selectedClips: SelectedClip[]
): Promise<Array<{ clipNumber: number; srtPath: string; captionText: string }>> {
  const outputDir = path.join('/tmp/clip-engine', jobId, 'clips');
  const results: Array<{ clipNumber: number; srtPath: string; captionText: string }> = [];

  for (let i = 0; i < selectedClips.length; i++) {
    const clip = selectedClips[i];
    const clipNum = i + 1;

    // Get words within clip time range
    const clipWords = transcript.words.filter(
      (w) => w.start >= clip.start_time && w.end <= clip.end_time
    );

    if (clipWords.length === 0) {
      results.push({
        clipNumber: clipNum,
        srtPath: '',
        captionText: '',
      });
      continue;
    }

    // Group words into phrases (3-5 words per subtitle line)
    const phrases: Array<{ text: string; start: number; end: number }> = [];
    const wordsPerPhrase = 4;

    for (let j = 0; j < clipWords.length; j += wordsPerPhrase) {
      const phraseWords = clipWords.slice(j, j + wordsPerPhrase);
      phrases.push({
        text: phraseWords.map((w) => w.word).join(' '),
        start: phraseWords[0].start - clip.start_time, // relative to clip start
        end: phraseWords[phraseWords.length - 1].end - clip.start_time,
      });
    }

    // Generate SRT content
    let srtContent = '';
    phrases.forEach((phrase, idx) => {
      srtContent += `${idx + 1}\n`;
      srtContent += `${formatSrtTime(phrase.start)} --> ${formatSrtTime(phrase.end)}\n`;
      srtContent += `${phrase.text}\n\n`;
    });

    // Write SRT file
    const srtFile = path.join(outputDir, `clip_${clipNum}`, 'captions.srt');
    const dir = path.dirname(srtFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(srtFile, srtContent);

    // Upload SRT to storage
    const storagePath = `clips/${jobId}/${clipNum}/captions.srt`;
    await uploadFile(srtFile, storagePath);

    // Plain text transcript for the clip
    const captionText = clipWords.map((w) => w.word).join(' ');

    results.push({
      clipNumber: clipNum,
      srtPath: storagePath,
      captionText,
    });
  }

  console.log(`[${jobId}] Generated captions for ${results.length} clips`);
  return results;
}
