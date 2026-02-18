import * as fs from 'fs';
import { createServiceClient } from '../db';
import { TranscriptData, TranscriptWord, TranscriptUtterance } from '../../types';

const DEEPGRAM_API_URL = 'https://api.deepgram.com/v1/listen';

interface DeepgramWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
  speaker?: number;
}

interface DeepgramUtterance {
  speaker: number;
  start: number;
  end: number;
  transcript: string;
  words: DeepgramWord[];
}

interface DeepgramResponse {
  results: {
    channels: Array<{
      alternatives: Array<{
        transcript: string;
        words: DeepgramWord[];
      }>;
    }>;
    utterances?: DeepgramUtterance[];
  };
}

export async function transcribeAudio(
  jobId: string,
  audioPath: string
): Promise<TranscriptData> {
  const supabase = createServiceClient();

  await supabase
    .from('jobs')
    .update({ status: 'transcribing', progress: 30 })
    .eq('id', jobId);

  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error('DEEPGRAM_API_KEY is not set');
  }

  console.log(`[${jobId}] Sending audio to Deepgram for transcription...`);

  const audioBuffer = fs.readFileSync(audioPath);

  const params = new URLSearchParams({
    model: 'nova-2',
    punctuate: 'true',
    utterances: 'true',
    smart_format: 'true',
    diarize: 'true',
  });

  const response = await fetch(`${DEEPGRAM_API_URL}?${params.toString()}`, {
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': 'audio/wav',
    },
    body: audioBuffer,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Deepgram API error (${response.status}): ${errorText}`);
  }

  const result: DeepgramResponse = await response.json();

  await supabase
    .from('jobs')
    .update({ progress: 40 })
    .eq('id', jobId);

  // Extract structured transcript data
  const channel = result.results.channels[0];
  const alternative = channel.alternatives[0];

  const words: TranscriptWord[] = alternative.words.map((w) => ({
    word: w.word,
    start: w.start,
    end: w.end,
    confidence: w.confidence,
    speaker: w.speaker,
  }));

  const utterances: TranscriptUtterance[] = (result.results.utterances || []).map(
    (u) => ({
      speaker: u.speaker,
      start: u.start,
      end: u.end,
      transcript: u.transcript,
      words: u.words.map((w) => ({
        word: w.word,
        start: w.start,
        end: w.end,
        confidence: w.confidence,
        speaker: w.speaker,
      })),
    })
  );

  const transcriptData: TranscriptData = {
    words,
    utterances,
    full_text: alternative.transcript,
  };

  // Store transcript on the job
  await supabase
    .from('jobs')
    .update({
      transcript: transcriptData as unknown as Record<string, unknown>,
      progress: 45,
    })
    .eq('id', jobId);

  console.log(
    `[${jobId}] Transcription complete: ${words.length} words, ${utterances.length} utterances`
  );

  return transcriptData;
}
