import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateDocument, arrayRemove, Collections } from '@/firebase/firestore.helpers';
import { useAuthStore } from '@/store/slices/authStore';
import { useUiStore } from '@/store/slices/uiStore';
import { useConfirm } from '@/hooks/useDialog';
import { Work } from '@/types';

/**
 * Shown to a collaborator on a work they are named on. Authors add people
 * without asking, so this is how someone takes it off their profile.
 */
const LeaveCollaboration: React.FC<{ work: Work }> = ({ work }) => {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const showToast = useUiStore(s => s.showToast);
  // Above the early return below — hooks cannot sit after a conditional exit.
  const askConfirm = useConfirm();

  const { mutate: leave, isPending } = useMutation({
    mutationFn: () => updateDocument(Collections.WORKS, work.id, { collaborators: arrayRemove(user!.uid) }),
    onSuccess: () => showToast('You are no longer a collaborator on this work', 'success'),
    onError: () => showToast("Couldn't remove you. Please try again.", 'danger'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['work', work.id] });
      qc.invalidateQueries({ queryKey: ['collab-works', user?.uid] });
    },
  });

  if (!user || work.authorId === user.uid || !work.collaborators?.includes(user.uid)) return null;

  const confirm = async () => {
    const leaving = await askConfirm({
      header: 'Leave this collaboration?',
      message: 'The work will come off your profile and you will no longer be able to edit it.',
      confirmText: 'Leave',
      cancelText: 'Stay',
      destructive: true,
    });
    if (leaving) leave();
  };

  return (
    <p className="flex items-center justify-between gap-3 rounded-2xl bg-wilde-subtle px-4 py-2 mb-4 text-[13px]">
      <span>You're a collaborator on this work.</span>
      <button type="button" onClick={confirm} disabled={isPending}
        className="shrink-0 py-1 font-semibold text-fmt-artwork disabled:opacity-50">
        Leave
      </button>
    </p>
  );
};

export default LeaveCollaboration;
