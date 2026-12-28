import React from 'react';

interface MaskRevealProps {
  children: React.ReactNode;
  /**
   * Reveal only once this is true. Content that is already present on mount
   * should pass `true` immediately; content waiting on a fetch or an image
   * decode should pass the readiness flag, so the wipe coincides with the
   * arrival rather than running against a blank box.
   */
  show?: boolean;
  /**
   * Staggers the start. Handing a list index multiplied by 40–60ms gives a
   * cascade down the page; anything longer and the last item feels broken
   * rather than choreographed.
   */
  delayMs?: number;
  className?: string;
}

/**
 * Reveals content behind a soft-edged mask that wipes upward.
 *
 * The difference from a fade is where the eye goes. A fade changes the whole
 * area at once and has no direction; a mask sweeps, so it leads attention
 * down the content in reading order and gives the arrival a sense of the
 * content being uncovered rather than switched on.
 *
 * The mask lives in index.css as `.mask-reveal-wipe` — Tailwind has no mask
 * utilities — and the config animates its position. Under reduced motion that
 * CSS removes both the animation and the mask, so the content simply appears.
 *
 * Masking creates a containing block, so this renders a plain block wrapper
 * rather than a fragment; pass layout classes through `className` if the
 * wrapper needs to participate in a grid or flex parent.
 */
const MaskReveal: React.FC<MaskRevealProps> = ({
  children,
  show = true,
  delayMs = 0,
  className = '',
}) => {
  if (!show) return null;

  return (
    <div
      className={'mask-reveal-wipe motion-safe:animate-mask-reveal ' + className}
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
};

export default MaskReveal;
