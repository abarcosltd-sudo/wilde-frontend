import React, { useState } from 'react';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { brushOutline, pencilOutline, ticketOutline, bookOutline, cashOutline, earthOutline } from 'ionicons/icons';
import { useHistory, Link, Redirect } from 'react-router-dom';
import { useAuthStore } from '@/store/slices/authStore';
import { updateDocument, createDocument, getDocument } from '@/firebase/firestore.helpers';
import { CREATIVE_ROLES, ROUTES, legalRoute } from '@/constants';
import { Collections } from '@/firebase/firestore.helpers';
import { CreativeRole, User } from '@/types';
import Button from '@/components/ui/Button';
import { AUTH_INPUT_CLASS } from '@/pages/auth/authInput';
import { LEGAL_LAST_UPDATED, OPERATOR } from '@/features/legal/operator';
import { signOut } from '@/firebase/auth.helpers';
import { generateUsername } from '@/utils/username';
import { useUiStore } from '@/store/slices/uiStore';

const SLIDES = [
  { headline: 'Create.\nShare.\nDiscover.', icons: [brushOutline, pencilOutline, ticketOutline], sub: 'Join a community of creatives and bring your ideas to life.' },
  { headline: 'Write.\nPublish.\nEarn.', icons: [bookOutline, cashOutline, earthOutline], sub: 'Turn your creativity into a sustainable career.' },
];

/**
 * Onboarding now has two jobs, because two different people arrive here.
 *
 * Someone who signed up through the form already has a profile and only picks
 * their creative roles — that is the original flow, unchanged.
 *
 * Someone who arrived on a passwordless sign-in link has an account and no
 * profile at all: the link made the account, and nothing has asked them their
 * name, their handle, or whether they accept the Terms. The sign-up form asks
 * all three, and a link skips the form entirely, so this page has to ask
 * instead — the consent record especially, since there is otherwise no evidence
 * an invitee ever saw the Terms.
 *
 * It is also where the closed beta becomes visible. The allowlist is enforced
 * in firestore.rules, so an uninvited person gets a session and then a denied
 * write here. That is deliberate: the client never holds the list, cannot be
 * asked who is on it, and the refusal arrives from the one place that cannot be
 * talked out of it.
 */
const OnboardingPage: React.FC = () => {
  const [slide, setSlide] = useState(0);
  const [selectedRoles, setSelectedRoles] = useState<CreativeRole[]>([]);
  const [loading, setLoading] = useState(false);
  const [notInvited, setNotInvited] = useState(false);
  const { user, firebaseUser, setUser } = useAuthStore();
  const showToast = useUiStore(s => s.showToast);
  const history = useHistory();
  const isIdentityStep = slide === SLIDES.length;

  /** No profile yet, so this visit has to make one. */
  const isNewProfile = !user && !!firebaseUser;

  /**
   * Someone who has already been through onboarding does not see it again,
   * however they got here — a stale link, a typed URL, or a guard that sent
   * them while their profile was still loading.
   *
   * The test is `onboardedAt`, not the presence of a profile: a sign-up-form
   * account has a profile *before* it reaches this page and still needs to
   * choose its roles. Redirecting on "has a profile" would lock those accounts
   * out of the only step that asks.
   */
  const alreadyOnboarded = !!user?.onboardedAt;

  const [displayName, setDisplayName] = useState<string>(firebaseUser?.displayName ?? '');
  const [username, setUsername] = useState('');
  const [accepted, setAccepted] = useState(false);

  const toggleRole = (role: CreativeRole) => {
    setSelectedRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      if (user) {
        await updateDocument(Collections.USERS, user.uid, {
          roles: selectedRoles,
          onboardedAt: new Date().toISOString(),
        });
      } else if (firebaseUser) {
        /**
         * Read before writing, because `createDocument` uses `setDoc` with no
         * merge: against an existing profile it is a full overwrite, which
         * would reset followersCount, worksCount, streakCount and bio to their
         * starting values.
         *
         * The store saying there is no profile is not proof there is none. It
         * is null for the whole of the profile read in useAuth, so anything
         * that lands here during that window — which is exactly what the
         * unreset `isLoading` flag used to cause — would have overwritten a
         * real member's profile. This check answers from the database instead
         * of from the store, so the race cannot reach the write.
         */
        const existing = await getDocument<User>(Collections.USERS, firebaseUser.uid);
        if (existing) {
          const onboardedAt = new Date().toISOString();
          await updateDocument(Collections.USERS, firebaseUser.uid, {
            roles: selectedRoles,
            onboardedAt,
          });
          // Same value into the store as went into the database, so the
          // already-onboarded check above is true from here on without
          // waiting for the profile to be read again.
          setUser({ ...existing, uid: firebaseUser.uid, roles: selectedRoles, onboardedAt });
          history.replace(ROUTES.HOME);
          return;
        }
        await createDocument(Collections.USERS, {
          displayName: displayName.trim() || 'New Creative',
          /**
           * Their choice, falling back to a generated handle. Never derived
           * from the email address: the Users document is world-readable, so
           * the address stays in Firebase Auth. Nothing in the app enforces
           * uniqueness — see utils/username — so this is not checked here
           * either rather than implying a guarantee the rest of the app does
           * not keep.
           */
          username: username.trim().toLowerCase()
            || generateUsername(displayName || firebaseUser.displayName, firebaseUser.uid),
          /**
           * Omitted entirely when absent rather than set to undefined, which
           * Firestore rejects outright ("Unsupported field value: undefined").
           * An account made by a sign-in link has no photo, so this is the
           * normal case here, not the edge case.
           */
          ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
          roles: selectedRoles,
          isPremium: false,
          followersCount: 0, followingCount: 0, worksCount: 0, totalSales: 0, streakCount: 0,
          // The consent trail the sign-up form would have recorded.
          termsAcceptedAt: new Date().toISOString(),
          termsVersion: LEGAL_LAST_UPDATED,
          onboardedAt: new Date().toISOString(),
        }, firebaseUser.uid);

        /**
         * The store has to be told, because nothing else will tell it. The
         * profile is read once, inside the onAuthStateChanged callback in
         * useAuth, and that fired before this profile existed. The auth state
         * itself has not changed, so the listener will not run again.
         *
         * Without this the guards still see a session with no profile and send
         * them straight back here — a loop that only a manual page refresh
         * breaks. It is read back rather than assembled from the values above
         * so that it matches what useAuth would have loaded.
         */
        const profile = await getDocument<User>(Collections.USERS, firebaseUser.uid);
        if (profile) setUser({ ...profile, uid: firebaseUser.uid });
      } else {
        return;
      }
      history.replace(ROUTES.HOME);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'permission-denied') {
        // The rules refused the profile, which during the closed beta means
        // this address is not on the list. Nothing to retry.
        setNotInvited(true);
      } else {
        console.error('Could not finish onboarding:', code, err);
        showToast('We could not finish setting up your account. Please try again.', 'danger');
      }
    } finally {
      setLoading(false);
    }
  };

  if (alreadyOnboarded) return <Redirect to={ROUTES.HOME} />;

  if (notInvited) {
    return (
      <IonPage>
        <IonContent className="ion-padding">
          <div className="max-w-sm mx-auto pt-16 flex flex-col gap-4 text-center">
            <img src="/wilde_logo2.png" alt="WILDE" className="w-20 h-20 mx-auto object-contain" />
            <h2 className="text-2xl font-bold">WILDE is invite-only right now</h2>
            <p className="text-sm text-wilde-muted">
              We are opening with a first group of 100 creatives. This address is not
              on that list yet — if you think it should be, write to{' '}
              <a href={`mailto:${OPERATOR.supportEmail}`} className="font-semibold text-brand underline">
                {OPERATOR.supportEmail}
              </a>.
            </p>
            <Button
              expand="block"
              onClick={async () => { await signOut(); history.replace(ROUTES.SIGN_IN); }}
            >
              Sign out
            </Button>
          </div>
        </IonContent>
      </IonPage>
    );
  }

  if (isIdentityStep) {
    const canFinish = !isNewProfile || (displayName.trim() !== '' && accepted);
    return (
      <IonPage>
        <IonContent className="ion-padding">
          <div className="max-w-sm mx-auto pt-12 flex flex-col gap-4">
            <h2 className="text-2xl font-bold text-center">Who are you?</h2>

            {isNewProfile && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="ob-name" className="text-xs text-wilde-muted">Your name</label>
                  <input
                    id="ob-name" value={displayName} required
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ada Okafor" autoComplete="name" className={AUTH_INPUT_CLASS}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="ob-username" className="text-xs text-wilde-muted">
                    Username <span className="text-wilde-muted">(optional)</span>
                  </label>
                  <input
                    id="ob-username" value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="adawrites" autoComplete="off" className={AUTH_INPUT_CLASS}
                  />
                  <p className="text-xs text-wilde-muted">
                    Leave it blank and we will make one from your name.
                  </p>
                </div>
                {/*
                  An invitee never saw the sign-up form, so this is the only
                  place the Terms are put in front of them. Starts unticked:
                  consent that arrives by default is not consent.
                */}
                <label htmlFor="ob-terms" className="flex items-start gap-2 text-xs leading-snug">
                  <input
                    id="ob-terms" type="checkbox" checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>
                    {"I'm at least 13 and I agree to the "}
                    <Link to={legalRoute('terms')} className="font-semibold text-brand underline underline-offset-2">
                      Terms of Service
                    </Link>
                    {' and the '}
                    <Link to={legalRoute('privacy')} className="font-semibold text-brand underline underline-offset-2">
                      Privacy Policy
                    </Link>.
                  </span>
                </label>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {CREATIVE_ROLES.map(r => (
                <button key={r.value}
                  onClick={() => toggleRole(r.value as CreativeRole)}
                  className={'flex items-center gap-3 border rounded-lg px-4 py-3 text-sm font-medium transition-colors ' +
                    (selectedRoles.includes(r.value as CreativeRole)
                      ? 'bg-wilde-black text-wilde-on-ink border-wilde-black'
                      : 'border-wilde-border')}>
                  <IonIcon icon={r.icon} aria-hidden="true" /><span>{r.label}</span>
                </button>
              ))}
            </div>
            <Button expand="block" isLoading={loading} disabled={!canFinish} onClick={handleFinish}>
              Get Started
            </Button>
          </div>
        </IonContent>
      </IonPage>
    );
  }

  const s = SLIDES[slide];
  return (
    <IonPage>
      <IonContent className="ion-padding">
        <div className="max-w-sm mx-auto pt-12 flex flex-col gap-6 min-h-full">
          <h2 className="text-3xl font-black text-center whitespace-pre-line">{s.headline}</h2>
          <div className="grid grid-cols-3 gap-3">
            {s.icons.map((icon, i) => (
              <div key={i} className="bg-wilde-subtle rounded-xl aspect-square flex items-center justify-center text-3xl">
                <IonIcon icon={icon} aria-hidden="true" />
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-wilde-muted">{s.sub}</p>
          <div className="flex-1" />
          <div className="flex items-center justify-between">
            <button className="text-sm text-wilde-muted min-h-11 px-2 -ml-2" onClick={() => setSlide(SLIDES.length)}>Skip</button>
            <div className="flex gap-1">
              {[...SLIDES, null].map((_, i) => (
                <div key={i} className={'w-2 h-2 rounded-full ' + (i === slide ? 'bg-wilde-black' : 'bg-wilde-sunken')} />
              ))}
            </div>
            <Button onClick={() => setSlide(s => s + 1)}>Next</Button>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default OnboardingPage;
