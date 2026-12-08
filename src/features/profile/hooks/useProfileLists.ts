import { useQuery } from '@tanstack/react-query';
import {
  getDocument, queryDocuments, Collections, where, limit,
} from '@/firebase/firestore.helpers';
import { useAuthStore } from '@/store/slices/authStore';
import { latestWorkIds, othersPublished } from '../profileLists';
import { Like, Work } from '@/types';

export type SavedList = 'likes' | 'reposts';

/** Published works by other people that name this person as a collaborator. */
export const useCollaborations = (uid: string | undefined) => {
  const { data = [], isPending } = useQuery({
    queryKey: ['collab-works', uid],
    // Status is filtered here: adding it to the query would need another index.
    queryFn: async () => othersPublished(
      await queryDocuments<Work>(Collections.WORKS, [where('collaborators', 'array-contains', uid)]),
      uid!,
    ),
    enabled: !!uid,
  });

  return { collaborations: data, isLoading: isPending };
};

/**
 * What a person has liked or reposted. Read only when its tab is open, since it
 * costs a read per work. Likes and reposts are visible to signed-in users.
 */
export const useSavedWorks = (uid: string | undefined, list: SavedList, enabled: boolean) => {
  const { user } = useAuthStore();

  const { data = [], isPending, isError } = useQuery({
    queryKey: ['profile-list', uid, list],
    queryFn: async () => {
      const rows = await queryDocuments<Like>(
        list === 'likes' ? Collections.LIKES : Collections.REPOSTS,
        [where('userId', '==', uid), limit(500)],
      );
      const works = await Promise.all(
        latestWorkIds(rows).map(id => getDocument<Work>(Collections.WORKS, id)),
      );
      return othersPublished(works, uid!);
    },
    enabled: enabled && !!uid && !!user,
  });

  return { works: data, isLoading: isPending, isError };
};
