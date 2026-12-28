import { useEffect, useRef, useState } from 'react';

/** Matches the `confirm-pulse` animation in tailwind.config.js. */
const PULSE_MS = 420;

/**
 * Fires a one-shot pulse when something becomes true.
 *
 * The press states already in the app say "I received your tap". This says
 * "it worked", which is a different message and belongs at a different moment
 * — so it watches the resulting state rather than the click. Because every
 * one of these actions is an optimistic mutation, that state flips within a
 * frame and the pulse still feels immediate.
 *
 * Deliberately one-directional: liking pulses, unliking does not. An undo
 * does not need celebrating, and pulsing both ways turns a quiet list into a
 * twitchy one.
 *
 * @param active The settled state — `isLiked`, `isSaved`, and so on.
 * @returns Whether the pulse class should be applied right now.
 *
 * @example
 * const pulsing = useConfirmPulse(isLiked);
 * <IonIcon className={pulsing ? 'motion-safe:animate-confirm-pulse' : ''} />
 */
export function useConfirmPulse(active: boolean): boolean {
  const [pulsing, setPulsing] = useState(false);
  /**
   * Seeded with the initial value so a card that renders already-liked — any
   * scroll back up a feed — does not pulse on mount. Only a change during this
   * element's life counts.
   */
  const wasActive = useRef(active);

  useEffect(() => {
    const previous = wasActive.current;
    wasActive.current = active;

    // Only false -> true. Everything else, including the mount pass, is silent.
    if (!active || previous) return;

    setPulsing(true);
    const timer = setTimeout(() => setPulsing(false), PULSE_MS);
    return () => clearTimeout(timer);
  }, [active]);

  return pulsing;
}
