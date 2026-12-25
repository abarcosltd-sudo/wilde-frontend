import React from 'react';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';
import { useHistory, Link } from 'react-router-dom';
import { PAGE_CLASS } from '@/components/layout/Page';
import IconButton from '@/components/ui/IconButton';
import { LEGAL_DOCUMENTS } from '@/features/legal/content';
import { LEGAL_LAST_UPDATED } from '@/features/legal/operator';
import { legalRoute, ROUTES } from '@/constants';

/**
 * One address for all the small print, so a link in an email, an app store
 * listing or a payment provider's onboarding form has somewhere to point.
 */
const LegalIndexPage: React.FC = () => {
  const history = useHistory();

  return (
    <IonPage>
      <IonContent>
        <div className={PAGE_CLASS}>
          <div className="mx-auto w-full max-w-xl">
            <div className="flex items-center gap-2 mb-1 -ml-2">
              <IconButton icon={chevronBackOutline} label="Go back" onClick={() => history.goBack()} />
              <h1 className="text-[28px] font-bold tracking-tight leading-none">Legal</h1>
            </div>
            <p className="text-[15px] leading-snug text-wilde-muted mb-6 pl-1">
              The terms you are agreeing to, and what we do with your data.
              Last updated {LEGAL_LAST_UPDATED}.
            </p>

            <ul>
              {LEGAL_DOCUMENTS.map(doc => (
                <li key={doc.id}>
                  <Link to={legalRoute(doc.id)}
                    className="flex items-center gap-3 py-4 border-b border-wilde-border w-full
                      text-left transition-colors active:bg-wilde-subtle">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{doc.title}</span>
                      <span className="block text-[13px] text-wilde-muted text-pretty">
                        {doc.summary}
                      </span>
                    </span>
                    <IonIcon icon={chevronForwardOutline} aria-hidden="true"
                      className="text-wilde-muted shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>

            <p className="text-[14px] leading-snug text-wilde-muted mt-6">
              Looking for a plain-English account of what WILDE stores and who can see it?
              That lives in{' '}
              <Link to={ROUTES.PRIVACY} className="font-semibold text-brand underline underline-offset-2">
                Settings → Privacy
              </Link>
              . It says the same things with less ceremony.
            </p>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LegalIndexPage;
