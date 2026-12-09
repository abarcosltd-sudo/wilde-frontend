import React from 'react';
import { IonIcon } from '@ionic/react';
import { star } from 'ionicons/icons';
import { isPremiumActive } from '@/features/premium/premiumRules';
import { User } from '@/types';

/**
 * A small star after a Premium member's name. Renders nothing for anyone else,
 * so callers can place it without checking. A star rather than a tick, which
 * would read as "identity verified".
 */
const PremiumBadge: React.FC<{ user?: User | null; className?: string }> = ({ user, className = '' }) => {
  if (!isPremiumActive(user)) return null;
  return (
    <span role="img" aria-label="Premium member" title="Premium member"
      className={`inline-flex align-middle ml-1 text-brand ${className}`}>
      <IonIcon icon={star} aria-hidden="true" className="text-[0.8em]" />
    </span>
  );
};

export default PremiumBadge;
