import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDocument, queryDocuments, createDocument, deleteDocument, Collections, where, limit,
} from '@/firebase/firestore.helpers';
import { useAuthStore } from '@/store/slices/authStore';
import { useUiStore } from '@/store/slices/uiStore';
import { Like } from '@/types';

/**
 * A repost puts someone else's work on your profile, under Reposts. Like a Like,
 * its id is `{workId}_{userId}`, so it can only ever exist once per person.
 */

/** Everything the signed-in user has reposted, read once rather than per card. */
export const useMyReposts = () => {
  const { user } = useAuthStore();

  const { data = new Set<string>() } = useQuery({
    queryKey: ['my-reposts', user?.uid],
    queryFn: async () => {
      const rows = await queryDocuments<Like>(Collections.REPOSTS, [
        where('userId', '==', user!.uid), limit(500),
      ]);
      return new Set(rows.map(r => r.workId));
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 10,
  });

  return data;
};

export const useToggleRepost = () => {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const showToast = useUiStore(s => s.showToast);
  const key = ['my-reposts', user?.uid] as const;

  const { mutate: toggleRepost, isPending } = useMutation({
    mutationFn: async (workId: string) => {
      if (!user) throw new Error('Not signed in');
      const id = `${workId}_${user.uid}`;
      if (await getDocument(Collections.REPOSTS, id)) {
        await deleteDocument(Collections.REPOSTS, id);
        return false;
      }
      await createDocument(Collections.REPOSTS, { workId, userId: user.uid }, id);
      return true;
    },

    // The button flips on tap; the write is reconciled underneath.
    onMutate: async (workId: string) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Set<string>>(key);
      const next = new Set(previous ?? []);
      if (!next.delete(workId)) next.add(workId);
      qc.setQueryData(key, next);
      return { previous };
    },

    // Says where it went, which nothing else on the screen does.
    onSuccess: (reposted) =>
      showToast(reposted ? 'Reposted to your profile' : 'Repost removed', 'success'),

    onError: (_e, _workId, ctx) => {
      qc.setQueryData(key, ctx?.previous);
      showToast("Couldn't repost. Please try again.", 'danger');
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ['profile-list', user?.uid] });
    },
  });

  return { toggleRepost, isPending };
};
