import React from 'react';
import { IonIcon } from '@ionic/react';
import { repeatOutline } from 'ionicons/icons';
import { useMyReposts, useToggleRepost } from '@/hooks/useReposts';
import { useAuthStore } from '@/store/slices/authStore';
import { Work } from '@/types';

/** Nothing for your own work, or for work that is not published. */
const RepostButton: React.FC<{ work: Work; iconClass?: string }> = ({ work, iconClass = 'text-xl' }) => {
  const { user } = useAuthStore();
  const reposted = useMyReposts();
  const { toggleRepost, isPending } = useToggleRepost();

  if (!user || work.authorId === user.uid || work.status !== 'published') return null;
  const isReposted = reposted.has(work.id);

  return (
    <button type="button" onClick={() => toggleRepost(work.id)} disabled={isPending}
      aria-pressed={isReposted}
      aria-label={`${isReposted ? 'Remove repost of' : 'Repost'} ${work.title}`}
      className={'flex items-center transition-colors ' +
        (isReposted ? 'text-brand' : 'active:text-wilde-black')}>
      <IonIcon icon={repeatOutline} aria-hidden="true" className={iconClass} />
    </button>
  );
};

export default RepostButton;
