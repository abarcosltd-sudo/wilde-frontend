import React from 'react';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { chevronBackOutline, alertCircleOutline, businessOutline } from 'ionicons/icons';
import { useHistory, useParams, Redirect, Link } from 'react-router-dom';
import { PAGE_CLASS } from '@/components/layout/Page';
import IconButton from '@/components/ui/IconButton';
import { LEGAL_DOCUMENTS, findLegalDocument, LegalBlock } from '@/features/legal/content';
import { OPERATOR, LEGAL_LAST_UPDATED, hasPlaceholders } from '@/features/legal/operator';
import { ROUTES, legalRoute } from '@/constants';

const Block: React.FC<{ block: LegalBlock }> = ({ block }) => (
  <section className="mb-7">
    <h2 className="text-[17px] font-semibold mb-2 text-pretty">{block.heading}</h2>
    {block.body?.map(paragraph => (
      <p key={paragraph} className="text-[15px] leading-relaxed text-wilde-muted mb-2 last:mb-0">
        {paragraph}
      </p>
    ))}
    {block.list && (
      <ul className="list-disc pl-5 space-y-1.5 mt-2">
        {block.list.map(item => (
          <li key={item} className="text-[15px] leading-relaxed text-wilde-muted">{item}</li>
        ))}
      </ul>
    )}
  </section>
);

/**
 * Every legal document renders through here, from the data in
 * `features/legal/content`. One layout means they cannot drift apart in tone
 * or structure, and the business details below appear identically on all of
 * them — which is the point of putting them on a legal page at all.
 *
 * Deliberately reachable signed out: the sign-up form links to the Terms, and
 * a policy you have to create an account to read is no policy.
 */
const LegalDocPage: React.FC = () => {
  const history = useHistory();
  const { docId } = useParams<{ docId: string }>();
  const doc = findLegalDocument(docId);

  if (!doc) return <Redirect to={ROUTES.LEGAL} />;

  return (
    <IonPage>
      <IonContent>
        <div className={PAGE_CLASS}>
          <div className="mx-auto w-full max-w-xl pb-10">
            <div className="flex items-center gap-2 mb-1 -ml-2">
              <IconButton icon={chevronBackOutline} label="Go back" onClick={() => history.goBack()} />
              <h1 className="text-[28px] font-bold tracking-tight leading-tight text-balance">
                {doc.title}
              </h1>
            </div>

            <p className="text-[15px] leading-snug text-wilde-muted mb-1 pl-1">{doc.summary}</p>
            <p className="text-[13px] text-wilde-muted mb-6 pl-1">
              Last updated {LEGAL_LAST_UPDATED}
            </p>

            {/* Shown while operator.ts still holds TODO values. A document that
                names no real company is not yet doing its job, and that should
                be obvious on the page rather than only in the source. */}
            {hasPlaceholders && (
              <div role="alert" className="border border-amber-300 dark:border-amber-800 bg-amber-50
                dark:bg-amber-950/40 rounded-2xl p-4 mb-6">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold mb-1.5">
                  <IonIcon icon={alertCircleOutline} aria-hidden="true"
                    className="text-amber-600 dark:text-amber-400" />
                  Not ready to publish
                </h2>
                <p className="text-[14px] leading-snug text-wilde-muted">
                  This document still contains placeholder business details. Fill them in at
                  <code className="mx-1 text-[13px]">src/features/legal/operator.ts</code>
                  before launch — this notice disappears on its own once none are left.
                </p>
              </div>
            )}

            {doc.blocks.map(block => <Block key={block.heading} block={block} />)}

            <section className="border-t border-wilde-border pt-5 mb-7">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold mb-2">
                <IonIcon icon={businessOutline} aria-hidden="true" />
                Who operates WILDE
              </h2>
              <address className="not-italic text-[15px] leading-relaxed text-wilde-muted">
                {OPERATOR.legalName}
                {OPERATOR.legalName !== OPERATOR.tradingName && ` (trading as ${OPERATOR.tradingName})`}
                <br />
                {OPERATOR.registrationNumber}
                <br />
                {OPERATOR.address.map(line => <React.Fragment key={line}>{line}<br /></React.Fragment>)}
                <a href={`mailto:${OPERATOR.supportEmail}`}
                  className="font-semibold text-brand underline underline-offset-2">
                  {OPERATOR.supportEmail}
                </a>
              </address>
            </section>

            <nav aria-label="Other legal documents">
              <h2 className="text-[15px] font-semibold mb-2">The rest of the small print</h2>
              <ul className="space-y-1.5">
                {LEGAL_DOCUMENTS.filter(other => other.id !== doc.id).map(other => (
                  <li key={other.id}>
                    <Link to={legalRoute(other.id)}
                      className="text-[15px] text-brand underline underline-offset-2">
                      {other.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LegalDocPage;
