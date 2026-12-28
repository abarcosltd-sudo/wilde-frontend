import React from 'react';
import { Work } from '@/types';
import WorkCard from './WorkCard';
import MaskReveal from './MaskReveal';

/**
 * The one place that decides how a list of works is laid out.
 *
 * Every page previously wrote its own `grid grid-cols-2 gap-3`, which meant a
 * fixed two columns at every width — two very wide cards on a tablet, and the
 * same two on a desktop browser.
 */

interface Props {
  works: Work[];
  /**
   * Bento rhythm: the first work runs full width as a feature tile and the rest
   * fall into the normal grid beneath it. Reserved for the top of a feed, where
   * there is a genuine lead item — applying it to a filtered result list would
   * be promoting whatever happened to sort first.
   */
  bento?: boolean;
  className?: string;
}

const GRID_CLASS = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4';

/** Gap between one card's reveal and the next. */
const STAGGER_MS = 45;
/**
 * Caps the cascade. Past roughly this many cards the stagger stops adding
 * anything — the later ones are below the fold on any screen — and without a
 * cap a long results page would leave its last card waiting seconds for a
 * decoration nobody is looking at.
 */
const MAX_STAGGERED = 8;

const revealDelay = (index: number) => Math.min(index, MAX_STAGGERED) * STAGGER_MS;

const WorkGrid: React.FC<Props> = ({ works, bento, className = '' }) => {
  if (works.length === 0) return null;

  // One item makes a poor bento: a lone feature tile with nothing beside it is
  // just a big card, so it falls back to the plain grid.
  if (!bento || works.length < 3) {
    return (
      <div className={`${GRID_CLASS} ${className}`}>
        {works.map((work, i) => (
          <MaskReveal key={work.id} delayMs={revealDelay(i)}>
            <WorkCard work={work} />
          </MaskReveal>
        ))}
      </div>
    );
  }

  const [lead, ...rest] = works;

  return (
    <div className={`${GRID_CLASS} ${className}`}>
      {/* Spans the full row at every breakpoint, so the bento reads the same
          on a phone as on a desktop instead of only working at one width.
          MaskReveal carries the span itself rather than nesting inside it:
          a second wrapper would become the grid item and the span would be
          applied to a div that no longer touches the grid. */}
      <MaskReveal className="col-span-2 sm:col-span-3 lg:col-span-4">
        <WorkCard work={lead} size="feature" />
      </MaskReveal>
      {rest.map((work, i) => (
        // Offset by one: the lead tile already took the first slot.
        <MaskReveal key={work.id} delayMs={revealDelay(i + 1)}>
          <WorkCard work={work} />
        </MaskReveal>
      ))}
    </div>
  );
};

export default WorkGrid;
