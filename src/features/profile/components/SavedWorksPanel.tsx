import React from 'react';
import WorkGrid from '@/components/ui/WorkGrid';
import { SkeletonScreen, WorkGridSkeleton } from '@/components/ui/Skeleton';
import { SavedList, useSavedWorks } from '../hooks/useProfileLists';

interface Props {
  uid: string;
  list: SavedList;
  /** Who the empty message is about: "you" on your own profile, else their name. */
  who: string;
}

/** The Likes or Reposts tab of a profile. */
const SavedWorksPanel: React.FC<Props> = ({ uid, list, who }) => {
  const { works, isLoading, isError } = useSavedWorks(uid, list, true);
  const verb = list === 'likes' ? 'liked' : 'reposted';

  if (isError) {
    return (
      <p role="alert" className="text-sm text-wilde-muted text-center py-12">
        Couldn't load this list. Please try again later.
      </p>
    );
  }
  if (isLoading) {
    return <SkeletonScreen label={list}><WorkGridSkeleton count={4} /></SkeletonScreen>;
  }
  if (works.length === 0) {
    return (
      <p className="text-sm text-wilde-muted text-center py-12 text-pretty">
        Other people's work that {who} {who === 'you' ? 'have' : 'has'} {verb} will show here.
      </p>
    );
  }
  return <WorkGrid works={works} />;
};

export default SavedWorksPanel;
