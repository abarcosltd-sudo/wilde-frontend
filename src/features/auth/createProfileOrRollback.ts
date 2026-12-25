/**
 * Keep the Auth account and the Users profile in step at sign-up.
 *
 * Creating an account is two writes against two systems — Firebase Auth, then
 * Firestore — and there is no transaction spanning them. If the second fails,
 * the first has already happened: an account exists with no profile, the
 * person is told sign-up failed, and because their email is now taken, trying
 * again returns "email already in use" with no way forward. One such account
 * exists in this project already, which is how the gap was found.
 *
 * So the first write is undone by hand. Extracted from the page because the
 * ordering is the whole point and is worth pinning down in tests: the app has
 * no renderer in its test setup, and this is the part that matters.
 */

export type RollbackOutcome =
  /** Both writes landed. */
  | { status: 'created' }
  /**
   * The profile failed and the account was removed, so nothing was left
   * behind. The caller should report the original failure — trying again will
   * now work.
   */
  | { status: 'rolled-back'; error: unknown }
  /**
   * The profile failed AND the account could not be removed. An account now
   * exists with no profile. "Try again" is wrong advice here, so the caller
   * must say something different.
   */
  | { status: 'orphaned'; error: unknown; rollbackError: unknown };

export interface RollbackDeps {
  /** Write the Users document. */
  writeProfile: () => Promise<unknown>;
  /** Delete the account that was just created. */
  deleteAccount: () => Promise<unknown>;
}

export async function createProfileOrRollback(
  { writeProfile, deleteAccount }: RollbackDeps,
): Promise<RollbackOutcome> {
  try {
    await writeProfile();
    return { status: 'created' };
  } catch (error) {
    try {
      await deleteAccount();
      return { status: 'rolled-back', error };
    } catch (rollbackError) {
      return { status: 'orphaned', error, rollbackError };
    }
  }
}
