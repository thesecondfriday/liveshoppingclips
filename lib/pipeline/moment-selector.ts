import Anthropic from '@anthropic-ai/sdk';
import { createServiceClient } from '../db';
import { CandidateMoment, SelectedClip } from '../../types';

export async function selectMoments(
  jobId: string,
  candidates: CandidateMoment[],
  clipCount: number = 5
): Promise<SelectedClip[]> {
  const supabase = createServiceClient();

  await supabase
    .from('jobs')
    .update({ progress: 58 })
    .eq('id', jobId);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not set');
  }

  console.log(
    `[${jobId}] Sending ${candidates.length} candidates to Claude for moment selection...`
  );

  const anthropic = new Anthropic({ apiKey });

  const candidateData = candidates.map((c) => ({
    index: c.index,
    start_time: c.start_time,
    end_time: c.end_time,
    peak_time: c.peak_time,
    peak_score: c.peak_score,
    avg_score: c.avg_score,
    transcript_excerpt: c.transcript_excerpt,
    signal_scores: c.scores,
  }));

  const prompt = `You are an AI assistant that identifies the best moments from live selling streams to turn into short-form video clips for social media (TikTok, Reels, Shorts).

You are given a list of candidate moments from a live selling stream, each with transcript context and signal scores.

Your job is to:
1. Select the top ${clipCount} moments that would make the most engaging, shareable clips
2. For each selected moment, determine the ideal start and end timestamps (clips should be 15-60 seconds)
3. Classify each clip into a category
4. Write a suggested social media caption for each clip
5. Explain WHY each moment is clip-worthy (for internal logging)

Categories:
- sold_moment: A product being sold, auction won, "SOLD!" energy
- product_reveal: Seller showing off a product for the first time, unboxing
- bidding_war: Active competitive bidding, escalating prices
- price_drop: Price reduction announcement, deal reveal
- reaction: Big audience reaction, seller excitement, surprise
- general_highlight: Other notable moment worth clipping

For clip boundaries:
- Start 3-5 seconds BEFORE the key moment for context
- End at a natural pause, sentence end, or transition
- Avoid cutting mid-sentence
- Ideal clip length is 20-45 seconds for social media

Candidate moments:
${JSON.stringify(candidateData, null, 2)}

Respond in JSON format only (no markdown, no code blocks):
{
  "selected_clips": [
    {
      "candidate_index": 0,
      "start_time": 145.5,
      "end_time": 178.2,
      "category": "sold_moment",
      "caption": "When the crowd went WILD for this vintage find #liveselling #vintage",
      "reasoning": "Strong audio peak combined with 'SOLD' keyword and high transcript density"
    }
  ]
}`;

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  });

  const responseText =
    response.content[0].type === 'text' ? response.content[0].text : '';

  // Parse the JSON response (handle potential markdown wrapping)
  let jsonStr = responseText.trim();
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  let parsed: { selected_clips: SelectedClip[] };
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    console.error(`[${jobId}] Failed to parse Claude response:`, responseText);
    throw new Error('Failed to parse AI moment selection response');
  }

  const selectedClips = parsed.selected_clips;

  // Store selected moments on job
  await supabase
    .from('jobs')
    .update({
      selected_moments: selectedClips as unknown as Record<string, unknown>[],
      progress: 65,
    })
    .eq('id', jobId);

  console.log(`[${jobId}] AI selected ${selectedClips.length} clips`);

  return selectedClips;
}
