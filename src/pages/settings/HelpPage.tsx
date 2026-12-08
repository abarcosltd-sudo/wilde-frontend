import React, { useState } from 'react';
import { PAGE_CLASS } from '@/components/layout/Page';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { chevronBackOutline, chevronDownOutline, mailOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import IconButton from '@/components/ui/IconButton';

const SUPPORT_EMAIL = 'abarcosltd@gmail.com';

/**
 * Answers describe how the app actually behaves today — including the parts
 * that aren't built yet — rather than promising features that don't exist.
 */
const FAQS: { q: string; a: string }[] = [
  {
    q: 'How do I publish a work?',
    a: 'Open it in the Writing Studio and tap Publish. Drafts stay private to you '
     + 'until then. Once published, it appears on Home and in Explore, and everyone '
     + 'who follows you gets a notification.',
  },
  {
    q: 'How do chapters work?',
    a: 'Long Works are split into chapters — use the + button above the editor to add '
     + 'one, and tap a chapter to switch between them. Every other work type is a '
     + 'single document. Readers see the chapters stitched together in order.',
  },
  {
    q: 'How do I charge for a work?',
    a: 'Tap Publish in the Writing Studio and choose "Sell it", then set a price. That '
     + 'is the only place a price can be set — a draft has no price. Once published, the '
     + 'work appears in the Marketplace, and readers see a free preview of roughly half '
     + 'the text before a prompt to unlock the rest. Publishing again lets you change the '
     + 'price or make it free.',
  },
  {
    q: 'How do I offer a service?',
    a: 'Open the Marketplace, switch to the Services tab and tap "Offer a service". You '
     + 'set a title, what you offer, your specialties and a price per project. Interested '
     + 'people reach you through the Hire button on your listing.',
  },
  {
    q: 'When do I get paid?',
    a: 'Buyers pay by card through Paystack or Flutterwave, and a completed sale is added '
     + 'to your Sales total. Payouts to your own bank account are not automated yet — the '
     + 'money sits with the platform until we arrange a transfer with you. We will contact '
     + 'you before that changes.',
  },
  {
    q: 'Who can leave a review on my profile?',
    a: 'Only someone who has completed a purchase from you, and only once. That is why '
     + 'the review form appears for some visitors and not others.',
  },
  {
    q: 'How do collaborations work?',
    a: 'In the Writing Studio, tap Collaborate to invite other creatives. They appear in '
     + 'the collaborator row, and tapping it opens a shared view of the work with comments.',
  },
  {
    q: 'What shows on my profile?',
    a: 'Works holds what you published and published works you collaborated on. Other '
     + 'people\'s work that you like or repost is listed separately, under Likes and Reposts, '
     + 'where signed-in users can see it. If someone added you as a collaborator and you '
     + 'would rather not be, open the work and tap Leave.',
  },
  {
    q: 'How do I export my work?',
    a: 'Tap the download icon in the Writing Studio. PDF opens your print dialog — choose '
     + '"Save as PDF". Word and plain text download directly. Export may be limited to '
     + 'Premium members; the Premium page says what applies now.',
  },
  {
    q: 'How does Premium work?',
    a: 'Open Settings, then Premium, to see the monthly and yearly prices and what is '
     + 'included. You are not charged automatically: pay again when you want to continue, '
     + 'and any time left is added on. If it ends, nothing you wrote is locked or deleted.',
  },
  {
    q: 'What is Wilde AI?',
    a: 'A creative companion in the Writing Studio. The Muse offers ideas and questions before '
     + 'you start. The Spark, or the Unblock Me button, reads the end of what you have written and '
     + 'suggests ways on, including three options for the next line. It never adds anything to '
     + 'your work: you do the writing.',
  },
  {
    q: 'What is a streak?',
    a: 'The number of consecutive days you have saved work. Saving twice in one day counts '
     + 'once; missing a day resets it to 1.',
  },
];

const HelpPage: React.FC = () => {
  const history = useHistory();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <IonPage>
      <IonContent>
        <div className={PAGE_CLASS}>
          <div className="flex items-center gap-2 mb-4 -ml-2">
            <IconButton icon={chevronBackOutline} label="Go back" onClick={() => history.goBack()} />
            <h1 className="font-display text-2xl font-bold tracking-tight">Help &amp; Support</h1>
          </div>

          <div className="border border-wilde-border rounded-xl overflow-hidden mb-6">
            {FAQS.map((faq, i) => {
              const isOpen = openIndex === i;
              return (
                <div key={faq.q} className={i > 0 ? 'border-t border-wilde-border' : ''}>
                  <button
                    onClick={() => setOpenIndex(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex items-center justify-between gap-3 w-full text-left px-3 py-3
                      transition-colors active:bg-wilde-subtle">
                    <span className="text-sm font-medium">{faq.q}</span>
                    <IonIcon icon={chevronDownOutline} aria-hidden="true"
                      className={'text-wilde-muted shrink-0 transition-transform ' +
                        (isOpen ? 'rotate-180' : '')} />
                  </button>
                  {isOpen && (
                    <p className="px-3 pb-3 text-sm leading-relaxed text-wilde-muted animate-fade-in">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <h2 className="text-sm font-bold mb-2">Still stuck?</h2>
          <p className="text-sm text-wilde-muted mb-3">
            Send us the details and we'll get back to you.
          </p>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('WILDE support request')}`}
            className="flex items-center justify-center gap-2 w-full border border-wilde-black
              rounded-lg py-2.5 text-sm font-medium transition-colors active:bg-wilde-subtle">
            <IonIcon icon={mailOutline} aria-hidden="true" />
            Contact support
          </a>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default HelpPage;
