import React, { useEffect, useState } from 'react';
import { IonModal, IonContent, IonIcon } from '@ionic/react';
import { closeOutline } from 'ionicons/icons';
import { useAiPrompts } from '../hooks/useAiPrompts';
import { AiMode, PROMPT_TOPICS, PROMPT_PLACEHOLDERS, SPARK_HELP } from '../promptTopics';
import { MAX_EXCERPT_CHARS } from '../excerpt';
import { WorkType } from '@/types';
import Button from '@/components/ui/Button';
import { usePremium } from '@/features/premium/hooks/usePremium';

interface Props {
  /** The tab to open on, or null while closed. */
  openOn: AiMode | null;
  onClose: () => void;
  workType: WorkType;
  /** The latest part of the work, from `recentWriting`. */
  writing: string;
}

const TABS: { mode: AiMode; name: string; about: string }[] = [
  { mode: 'muse',  name: 'The Muse',  about: 'Ideas and questions to get you started.' },
  { mode: 'spark', name: 'The Spark', about: 'Stuck? It reads your latest writing and offers ways on.' },
];

const chipClass = (chosen: boolean) =>
  'text-xs px-3 py-1.5 rounded-full transition-colors ' +
  (chosen ? 'bg-wilde-black text-wilde-on-ink' : 'border border-wilde-border');

/**
 * Wilde AI. It only ever shows suggestions: there is deliberately no way to put
 * its words into the work.
 */
const AiPromptModal: React.FC<Props> = ({ openOn, onClose, workType, writing }) => {
  const topics = PROMPT_TOPICS[workType];
  const helps = SPARK_HELP[workType];
  const [mode, setMode] = useState<AiMode>('muse');
  const [topic, setTopic] = useState(topics[0]);
  const [help, setHelp] = useState('Next line');
  const [idea, setIdea] = useState('');
  const [note, setNote] = useState('');
  const { generate, outputs, error, clearError, history, isGenerating } = useAiPrompts(workType);
  const { isLimited, pricing } = usePremium();

  useEffect(() => {
    setTopic(topics[0]);
    setIdea('');
  }, [workType]);

  useEffect(() => { if (openOn) setMode(openOn); }, [openOn]);

  const hasSpark = helps.length > 0;
  const tab: AiMode = hasSpark ? mode : 'muse';
  const isSpark = tab === 'spark';
  const chosen = isSpark ? help : topic;
  const text = isSpark ? note : idea;
  const output = outputs[tab];
  const needsWriting = isSpark && !writing;

  const choose = (next: AiMode) => {
    setMode(next);
    clearError();
  };

  const ask = () => generate({
    mode: tab,
    topic: chosen,
    prompt: text.trim(),
    ...(isSpark && { excerpt: writing }),
  });

  return (
    <IonModal isOpen={openOn !== null} onDidDismiss={onClose}
      initialBreakpoint={0.75} breakpoints={[0, 0.75, 1]}>
      <IonContent className="ion-padding">
        <div className="flex items-center justify-between mb-1">
          <button onClick={onClose}
            aria-label="Close"
            className="min-w-11 min-h-11 flex items-center justify-center text-xl rounded-full active:bg-wilde-subtle">
            <IonIcon icon={closeOutline} aria-hidden="true" />
          </button>
          <h2 className="font-bold">Wilde AI</h2>
          <span className="min-w-11" />
        </div>
        <div className="flex flex-col gap-4">
          <p className="text-center text-xs text-wilde-muted">
            We don't write your story. We help you find it.
          </p>

          {hasSpark && (
            <div className="flex gap-2">
              {TABS.map(t => (
                <button key={t.mode} type="button" onClick={() => choose(t.mode)}
                  aria-pressed={tab === t.mode}
                  className={`flex-1 py-2 text-sm font-semibold ${chipClass(tab === t.mode)}`}>
                  {t.name}
                </button>
              ))}
            </div>
          )}
          <p className="text-sm font-semibold">{TABS.find(t => t.mode === tab)!.about}</p>
          {isLimited && pricing && (
            <p className="text-xs text-wilde-muted -mt-2">
              {pricing.limits.freePromptsPerDay} free prompts a day. Premium gives you more.
            </p>
          )}

          <div className="flex gap-2 flex-wrap">
            {(isSpark ? helps : topics).map(t => (
              <button key={t} type="button"
                onClick={() => (isSpark ? setHelp : setTopic)(t)}
                aria-pressed={chosen === t}
                className={chipClass(chosen === t)}>
                {t}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="wilde-ai-text" className="text-xs text-wilde-muted mb-1 block">
              {isSpark ? 'What are you stuck on? (optional)' : 'Your idea'}
            </label>
            <textarea
              id="wilde-ai-text"
              value={text}
              onChange={e => (isSpark ? setNote : setIdea)(e.target.value)}
              maxLength={100}
              rows={isSpark ? 2 : 3}
              placeholder={isSpark ? 'She should leave, but I don’t know why she would…' : PROMPT_PLACEHOLDERS[workType]}
              className="w-full border border-wilde-border rounded-lg px-3 py-2 text-sm resize-none" />
            <p className="text-right text-xs text-wilde-muted">{text.length}/100</p>
          </div>

          {/* Said where the choice is made, not only on the Privacy page. */}
          {isSpark && (
            <p className="text-xs text-wilde-muted -mt-3">
              {needsWriting
                ? 'Write something first, or use The Muse to get started.'
                : `Sends the end of your writing (up to ${MAX_EXCERPT_CHARS.toLocaleString()} characters) to OpenAI.`}
            </p>
          )}

          {error && (
            <div role="alert"
              className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {output && (
            <div>
              <div role="status"
                className="bg-wilde-subtle rounded-lg p-3 text-sm leading-relaxed whitespace-pre-wrap">
                {output}
              </div>
              <p className="text-xs text-wilde-muted mt-1">
                Close this and write it your way. Your suggestions stay here.
              </p>
            </div>
          )}
          {/* The server rejects an empty request, so don't spend a round trip to find out. */}
          <Button isLoading={isGenerating} disabled={isSpark ? needsWriting : !idea.trim()} onClick={ask}>
            {isSpark ? 'Unblock me' : 'Inspire me'}
          </Button>

          {history.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-wilde-muted mb-2">History</h3>
              {history.map(h => (
                <details key={h.id} className="text-xs text-wilde-muted border-b border-wilde-border py-2">
                  <summary className="cursor-pointer">{h.prompt || h.topic}</summary>
                  <p className="mt-2 whitespace-pre-wrap">{h.output}</p>
                </details>
              ))}
            </div>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
};

export default AiPromptModal;
