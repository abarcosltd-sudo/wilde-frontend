import React from 'react';
import { IonIcon } from '@ionic/react';
import { useConfirmPulse } from '@/hooks/useConfirmPulse';

interface CrossfadeIconProps {
  /** Shown when `active` is true — usually the filled glyph. */
  activeIcon: string;
  /** Shown when `active` is false — usually the outline glyph. */
  idleIcon: string;
  active: boolean;
  /** Size and colour classes, as they would be passed to IonIcon. */
  className?: string;
  /**
   * Classes for the wrapping span — margins, positioning, anything about how
   * the icon sits among its siblings. Kept separate because `className` is
   * applied to both stacked glyphs, where a margin would be set twice on two
   * items sharing one grid cell and layout would read as a side effect of
   * styling the artwork.
   */
  wrapperClassName?: string;
  /**
   * Pulse the icon when `active` becomes true. On by default: every toggle
   * that swaps a glyph is also an action worth confirming. Turn it off for
   * icons that change as a side effect of something else, such as a tab
   * becoming current, where a pulse would be noise.
   */
  pulse?: boolean;
}

/**
 * Two glyphs crossfading through a blur, instead of one being swapped for the
 * other between frames.
 *
 * A hard swap is the single most common way a toggle gives itself away as a
 * state change rather than a thing responding. Fading alone is not enough —
 * at icon scale it reads as a flicker — so the outgoing glyph also blurs and
 * shrinks very slightly as it leaves, which is what sells one shape becoming
 * another.
 *
 * Both glyphs are always rendered, stacked in a single grid cell so the span
 * sizes to the icon and nothing shifts. Both are hidden from assistive tech:
 * the state belongs on the parent control's `aria-pressed` and label, not on
 * a decorative glyph, and announcing two icons would be worse than announcing
 * neither.
 */
const CrossfadeIcon: React.FC<CrossfadeIconProps> = ({
  activeIcon,
  idleIcon,
  active,
  className = '',
  wrapperClassName = '',
  pulse = true,
}) => {
  const pulsing = useConfirmPulse(active);

  /**
   * Transitioning opacity and filter only. Transform carries the pulse, so
   * including it here would have the two animations fighting over the same
   * property.
   */
  const layer =
    'col-start-1 row-start-1 transition-[opacity,filter] duration-200 ease-out '
    + 'motion-reduce:transition-none ' + className;

  return (
    <span
      className={
        'grid place-items-center '
        + wrapperClassName + ' '
        + (pulse && pulsing ? 'motion-safe:animate-confirm-pulse' : '')
      }
    >
      <IonIcon
        icon={activeIcon}
        aria-hidden="true"
        className={layer + (active ? ' opacity-100 blur-0' : ' opacity-0 blur-[3px]')}
      />
      <IonIcon
        icon={idleIcon}
        aria-hidden="true"
        className={layer + (active ? ' opacity-0 blur-[3px]' : ' opacity-100 blur-0')}
      />
    </span>
  );
};

export default CrossfadeIcon;
