import { describe, expect, it } from 'vitest';
import { MAX_EXCERPT_CHARS, recentWriting } from '@/features/ai-assistant/excerpt';
import { PROMPT_TOPICS, SPARK_HELP } from '@/features/ai-assistant/promptTopics';

describe('recentWriting', () => {
  it('turns rich text into plain lines', () => {
    expect(recentWriting(['<div>The <b>sea</b> rose.</div><div>Salt &amp; cloud&nbsp;met.</div>'], true))
      .toBe('The sea rose.\n\nSalt & cloud met.');
  });

  it('leaves plain formats as written', () => {
    expect(recentWriting(['INT. BOAT - DAY\n\n<beat>'], false)).toBe('INT. BOAT - DAY\n\n<beat>');
  });

  // A new, empty chapter still gives The Spark the end of the one before.
  it('reads across chapters', () => {
    expect(recentWriting(['<p>One.</p>', ''], true)).toBe('One.');
  });

  it('keeps the end, from a whole word, and never more than the cap', () => {
    expect(recentWriting(['alpha bravo charlie delta'], false, 14)).toBe('charlie delta');
    expect(recentWriting(['word '.repeat(5_000)], false).length).toBeLessThanOrEqual(MAX_EXCERPT_CHARS);
  });

  it('is empty when nothing is written', () => {
    expect(recentWriting(['<div><br></div>'], true)).toBe('');
  });
});

describe('SPARK_HELP', () => {
  it('offers next lines for every written format and nothing for artwork', () => {
    for (const type of Object.keys(PROMPT_TOPICS) as (keyof typeof PROMPT_TOPICS)[]) {
      expect(SPARK_HELP[type].includes('Next line')).toBe(type !== 'artwork');
    }
  });
});
