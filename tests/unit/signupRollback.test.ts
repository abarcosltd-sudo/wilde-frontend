import { vi, describe, it, expect } from 'vitest';

import { createProfileOrRollback } from '@/features/auth/createProfileOrRollback';

/**
 * Sign-up writes to Auth and then to Firestore, with no transaction across
 * the two. These pin the ordering, because the failure mode is silent: an
 * account with no profile cannot be signed up again (the email is taken) and
 * does not show in the admin table, so nobody finds out until someone tries
 * to act on it months later.
 */
describe('createProfileOrRollback', () => {
  it('leaves the account alone when the profile write succeeds', async () => {
    const writeProfile = vi.fn().mockResolvedValue(undefined);
    const deleteAccount = vi.fn().mockResolvedValue(undefined);

    const out = await createProfileOrRollback({ writeProfile, deleteAccount });

    expect(out).toEqual({ status: 'created' });
    expect(writeProfile).toHaveBeenCalledOnce();
    // The important half: a successful sign-up must never delete the account.
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes the account when the profile write fails', async () => {
    const error = new Error('permission-denied');
    const writeProfile = vi.fn().mockRejectedValue(error);
    const deleteAccount = vi.fn().mockResolvedValue(undefined);

    const out = await createProfileOrRollback({ writeProfile, deleteAccount });

    expect(deleteAccount).toHaveBeenCalledOnce();
    expect(out).toEqual({ status: 'rolled-back', error });
  });

  it('carries the original error back, not the rollback', async () => {
    // The caller reports this to the user, so it must be the reason sign-up
    // failed — not a side effect of cleaning up after it.
    const error = new Error('username already taken');
    const out = await createProfileOrRollback({
      writeProfile: vi.fn().mockRejectedValue(error),
      deleteAccount: vi.fn().mockResolvedValue(undefined),
    });

    expect(out.status).toBe('rolled-back');
    expect((out as { error: unknown }).error).toBe(error);
  });

  it('reports an orphan when the rollback itself fails', async () => {
    const error = new Error('offline');
    const rollbackError = new Error('auth/requires-recent-login');

    const out = await createProfileOrRollback({
      writeProfile: vi.fn().mockRejectedValue(error),
      deleteAccount: vi.fn().mockRejectedValue(rollbackError),
    });

    // Distinct from 'rolled-back' precisely because the advice differs: here
    // the email is taken and retrying cannot succeed.
    expect(out).toEqual({ status: 'orphaned', error, rollbackError });
  });

  it('does not throw on either failure path', async () => {
    // The caller decides what the user sees; an exception escaping here would
    // skip that decision and fall into the page's generic handler.
    await expect(createProfileOrRollback({
      writeProfile: vi.fn().mockRejectedValue(new Error('x')),
      deleteAccount: vi.fn().mockRejectedValue(new Error('y')),
    })).resolves.toBeDefined();
  });

  it('attempts the profile write exactly once', async () => {
    // A retry here would double-write the Users document on a slow network.
    const writeProfile = vi.fn().mockRejectedValue(new Error('x'));
    await createProfileOrRollback({
      writeProfile,
      deleteAccount: vi.fn().mockResolvedValue(undefined),
    });
    expect(writeProfile).toHaveBeenCalledTimes(1);
  });
});
