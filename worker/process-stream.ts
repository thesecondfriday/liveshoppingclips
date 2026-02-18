import { createServiceClient } from '../lib/db';
import { downloadStream, cleanupWorkDir } from '../lib/pipeline/download';
import { transcribeAudio } from '../lib/pipeline/transcribe';
import { analyzeAudioEnergy } from '../lib/pipeline/audio-energy';
import { runScoring } from '../lib/pipeline/scorer';
import { selectMoments } from '../lib/pipeline/moment-selector';
import { cutClips } from '../lib/pipeline/cutter';
import { generateCaptions } from '../lib/pipeline/captions';
import { StreamJobData } from '../lib/queue';

export async function processStream(data: StreamJobData): Promise<void> {
  const { jobId, userId, streamUrl } = data;
  const supabase = createServiceClient();

  console.log(`[${jobId}] Starting stream processing: ${streamUrl}`);

  try {
    // Step 1: Download the VOD
    console.log(`[${jobId}] Step 1: Downloading stream...`);
    const { videoPath, audioPath, audioPathHQ } = await downloadStream(
      jobId,
      streamUrl
    );

    // Step 2: Transcribe
    console.log(`[${jobId}] Step 2: Transcribing audio...`);
    const transcript = await transcribeAudio(jobId, audioPath);

    // Step 3: Audio energy analysis
    console.log(`[${jobId}] Step 3: Analyzing audio energy...`);
    const audioEnergy = await analyzeAudioEnergy(jobId, audioPathHQ);

    // Get video duration from job metadata
    const { data: jobData } = await supabase
      .from('jobs')
      .select('metadata')
      .eq('id', jobId)
      .single();

    const duration = (jobData?.metadata as Record<string, unknown>)?.duration as number ||
      transcript.words.length > 0
        ? transcript.words[transcript.words.length - 1].end
        : 0;

    // Step 4 & 5: Scoring (includes keyword detection)
    console.log(`[${jobId}] Step 4-5: Scoring and identifying candidates...`);
    const { candidates } = await runScoring(
      jobId,
      transcript,
      audioEnergy,
      duration
    );

    if (candidates.length === 0) {
      throw new Error('No clip-worthy moments found in this stream');
    }

    // Step 6: AI Moment Selection
    console.log(`[${jobId}] Step 6: AI moment selection...`);
    const clipCount = Math.min(5, candidates.length);
    const selectedClips = await selectMoments(jobId, candidates, clipCount);

    if (selectedClips.length === 0) {
      throw new Error('AI could not select any clip moments');
    }

    // Step 7: Cut clips
    console.log(`[${jobId}] Step 7: Cutting clips...`);
    const cutResults = await cutClips(jobId, videoPath, selectedClips);

    // Step 8: Generate captions
    console.log(`[${jobId}] Step 8: Generating captions...`);
    const captionResults = await generateCaptions(
      jobId,
      transcript,
      selectedClips
    );

    // Step 9: Finalization — create clip records
    console.log(`[${jobId}] Step 9: Finalizing...`);

    for (let i = 0; i < selectedClips.length; i++) {
      const clip = selectedClips[i];
      const cutResult = cutResults.find((r) => r.clipNumber === i + 1);
      const captionResult = captionResults.find((r) => r.clipNumber === i + 1);

      if (!cutResult) continue;

      await supabase.from('clips').insert({
        job_id: jobId,
        user_id: userId,
        clip_number: i + 1,
        start_time: clip.start_time,
        end_time: clip.end_time,
        duration: cutResult.duration,
        score: candidates[clip.candidate_index]?.peak_score || 0,
        category: clip.category,
        caption_text: clip.caption,
        transcript_excerpt: captionResult?.captionText || '',
        video_path: cutResult.verticalPath,
        video_path_square: cutResult.squarePath,
        video_path_landscape: cutResult.landscapePath,
        thumbnail_path: cutResult.thumbnailPath,
        srt_path: captionResult?.srtPath || null,
        status: 'ready',
      });
    }

    // Mark job as complete
    await supabase
      .from('jobs')
      .update({
        status: 'complete',
        progress: 100,
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    // Deduct from user's clips_remaining
    const { data: profile } = await supabase
      .from('profiles')
      .select('clips_remaining')
      .eq('id', userId)
      .single();

    if (profile) {
      const remaining = Math.max(
        0,
        profile.clips_remaining - selectedClips.length
      );
      await supabase
        .from('profiles')
        .update({ clips_remaining: remaining })
        .eq('id', userId);
    }

    // Cleanup local files
    cleanupWorkDir(jobId);

    console.log(
      `[${jobId}] Processing complete! Generated ${cutResults.length} clips.`
    );
  } catch (error) {
    console.error(`[${jobId}] Processing failed:`, error);

    // Mark job as failed
    await supabase
      .from('jobs')
      .update({
        status: 'failed',
        error_message:
          error instanceof Error ? error.message : 'Unknown error occurred',
      })
      .eq('id', jobId);

    // Cleanup local files on failure too
    cleanupWorkDir(jobId);

    throw error;
  }
}
