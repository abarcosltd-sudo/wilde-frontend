import React, { useEffect, useRef, useState } from 'react';
import {
  IonPage, IonHeader, IonToolbar, IonContent, IonFooter, IonIcon,
} from '@ionic/react';
import {
  chevronBackOutline, sparklesOutline, addOutline, trashOutline, downloadOutline,
} from 'ionicons/icons';
import { useParams, useHistory } from 'react-router-dom';
import { useWritingStore } from '@/store/slices/writingStore';
import { useWorkEditor, PublishPricing } from '@/features/writing/hooks/useWorkEditor';
import { useChapters } from '@/features/writing/hooks/useChapters';
import { chapterLabel } from '@/features/writing/chapterLabel';
import { getStoragePath } from '@/firebase/storage.helpers';
import { useAuthStore } from '@/store/slices/authStore';
import { useUiStore } from '@/store/slices/uiStore';
import { useUsers } from '@/hooks/useUser';
import { useFileUpload } from '@/hooks/useFileUpload';
import { ROUTES } from '@/constants';
import { User, WorkType } from '@/types';
import Avatar from '@/components/ui/Avatar';
import IconButton from '@/components/ui/IconButton';
import RichTextEditor, { RichTextEditorHandle } from '@/components/ui/RichTextEditor';
import UploadDropzone from '@/components/ui/UploadDropzone';
import CollaboratorPickerModal from '@/features/writing/components/CollaboratorPickerModal';
import PublishModal from '@/features/writing/components/PublishModal';
import FormattingToolbar from '@/features/writing/components/FormattingToolbar';
import AiPromptModal from '@/features/ai-assistant/components/AiPromptModal';
import { AiMode } from '@/features/ai-assistant/promptTopics';
import { recentWriting } from '@/features/ai-assistant/excerpt';
import {
  exportWork, plainToHtml, EXPORT_FORMATS, ExportFormat,
} from '@/features/premium/services/export.service';
import { EXPORT_ENABLED } from '@/features/featureFlags';
import { escapeHtml, formatBytes } from '@/utils';
import { useConfirm, usePrompt } from '@/hooks/useDialog';
import { saveStatusFor } from '@/utils/workFlow';
import { usePremium } from '@/features/premium/hooks/usePremium';
import { canChangeWords, countWords } from '@/features/premium/premiumRules';

/**
 * Storage rules cap uploads under `works/{workId}` at 20MB and don't restrict
 * content type, so both limits are enforced here too — a 19MB bitmap would be
 * accepted by the server but is a poor thumbnail and a slow feed.
 */
const COVER_MAX_BYTES = 5 * 1024 * 1024;

const TYPE_CONFIG: Record<WorkType, {
  sectionLabel?: string;
  placeholder: string;
  font: string;
  showToolbar: boolean;
}> = {
  short_story: { placeholder: 'Once upon a time…',                             font: 'font-serif',        showToolbar: true  },
  long_work:   { placeholder: 'Begin your story…', sectionLabel: 'Chapter 1',   font: 'font-serif',        showToolbar: true  },
  poetry:      { placeholder: 'Let the words find their own shape…',           font: 'font-serif italic', showToolbar: false },
  screenplay:  { placeholder: 'INT. LOCATION - DAY\n\nAction description…',    font: 'font-mono',         showToolbar: false },
  playlet:     { placeholder: 'ACT 1, SCENE 1\n\nStage direction…',            font: 'font-mono',         showToolbar: false },
  artwork:     { placeholder: 'Describe this piece…',                          font: '',                  showToolbar: false },
};

const WritingStudioPage: React.FC = () => {
  const { workId } = useParams<{ workId: string }>();
  const history = useHistory();
  const { user } = useAuthStore();
  const { currentWork, updateContent, updateTitle, setCoverImage, setCollaborators, isSaving } = useWritingStore();
  const { load, save, publish } = useWorkEditor(workId);
  const showToast = useUiStore(s => s.showToast);
  const askConfirm = useConfirm();
  const askFor = usePrompt();
  const [isPickerOpen, setPickerOpen] = useState(false);
  const [isPublishOpen, setPublishOpen] = useState(false);
  const [aiOpenOn, setAiOpenOn] = useState<AiMode | null>(null);
  const editorRef = useRef<RichTextEditorHandle>(null);

  useEffect(() => { load(); }, [workId]);

  useEffect(() => {
    if (currentWork && user && currentWork.authorId !== user.id) {
      history.replace(ROUTES.READ_WORK.replace(':workId', workId));
    }
  }, [currentWork?.authorId, user?.id]);

  // Served from the shared user cache, so the avatars are already warm if these
  // collaborators appeared anywhere else the user has been.
  const { users: collaboratorProfiles } = useUsers(currentWork?.collaborators ?? []);

  const type = currentWork?.type ?? 'short_story';
  const config = TYPE_CONFIG[type];
  // Prose is set at 18px on a 1.65 line, as in the spec; the monospaced formats
  // (screenplay, play) stay compact because their layout depends on column width.
  const bodySize = config.font.includes('mono') ? 'text-sm leading-relaxed' : 'text-[18px] leading-[1.65]';
  const hasCover = !!currentWork?.coverImageUrl;
  // Already published: readers can see this version, so saving and pricing mean
  // something different from what they do on a draft.
  const isLive = currentWork?.status === 'published';

  // Long works keep their text in Chapter documents; every other type keeps a
  // single flat `content` string on the Work itself.
  const isLongWork = type === 'long_work';
  const { chapters, addChapter, saveChapter, removeChapter } =
    useChapters(workId, isLongWork, currentWork?.content);

  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [chapterDraft, setChapterDraft] = useState('');

  const activeChapter = chapters.find(c => c.id === activeChapterId) ?? chapters[0] ?? null;

  useEffect(() => {
    if (activeChapter && activeChapter.id !== activeChapterId) setActiveChapterId(activeChapter.id);
  }, [activeChapter?.id]);

  // Reload the editor buffer whenever the selected chapter changes.
  useEffect(() => { setChapterDraft(activeChapter?.content ?? ''); }, [activeChapter?.id]);

  /** Flushes the open chapter before moving away from it, so edits aren't lost. */
  const flushActiveChapter = async () => {
    if (!isLongWork || !activeChapter || chapterDraft === activeChapter.content) return;
    await saveChapter(activeChapter.id, { content: chapterDraft });
  };

  const handleSelectChapter = async (chapterId: string) => {
    if (chapterId === activeChapter?.id) return;
    await flushActiveChapter();
    setActiveChapterId(chapterId);
  };

  const handleAddChapter = async () => {
    await flushActiveChapter();
    const id = await addChapter(undefined);
    setActiveChapterId(id);
    setChapterDraft('');
  };

  const handleDeleteChapter = async (chapterId: string) => {
    const confirmed = await askConfirm({
      header: 'Delete this chapter?',
      message: 'Its text will be permanently removed.',
      confirmText: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    removeChapter(chapterId);
    if (chapterId === activeChapter?.id) setActiveChapterId(null);
  };

  const editorValue = isLongWork ? chapterDraft : (currentWork?.content ?? '');

  // The free limit is per work, so a long work counts every chapter, with the
  // open one as it stands in the editor.
  const { isLimited, wordLimit } = usePremium();
  const wordsWith = (body: string) => (isLongWork
    ? chapters.reduce((sum, c) =>
        sum + countWords(c.id === activeChapter?.id ? body : (c.content ?? ''), true), 0)
    : countWords(body, config.showToolbar));
  const wordCount = wordLimit === null ? 0 : wordsWith(editorValue);

  /** Read only while Wilde AI is open. A long work gives the chapters up to this one. */
  const writingForAi = () => {
    if (aiOpenOn === null || type === 'artwork') return '';
    if (!isLongWork) return recentWriting([editorValue], config.showToolbar);
    const upToHere = chapters.slice(0, chapters.findIndex(c => c.id === activeChapter?.id) + 1);
    return recentWriting(
      upToHere.map(c => (c.id === activeChapter?.id ? chapterDraft : (c.content ?? ''))), true);
  };

  /** The one way text gets into a work, so the limit cannot be stepped round. */
  const handleEditorChange = (next: string): boolean => {
    if (wordLimit !== null && !canChangeWords(wordCount, wordsWith(next), wordLimit)) {
      // At the limit the notice above the editor already says why. Below it, a
      // large paste was refused and needs explaining.
      if (wordCount < wordLimit) {
        showToast(`That would take this work past ${wordLimit.toLocaleString()} words`, 'warning');
      }
      return false;
    }
    (isLongWork ? setChapterDraft : updateContent)(next);
    return true;
  };

  /** A textarea snaps back by itself when an edit is refused; the caret must be put back. */
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.target;
    const caret = el.selectionStart - (el.value.length - editorValue.length);
    if (!handleEditorChange(el.value)) {
      // React restores the old value as this event finishes; a microtask runs
      // straight after, and unlike an animation frame also runs in a hidden tab.
      queueMicrotask(() => el.setSelectionRange(caret, caret));
    }
  };

  /**
   * Saves before leaving for the Premium page, so going to pay never costs the
   * writer what they have just typed.
   */
  const offerPremium = async (title: string, text: string) => {
    const confirmed = await askConfirm({
      header: title,
      message: `${text} Your work will be saved first${isLive ? ', and readers will see the changes' : ''}.`,
      confirmText: 'See Premium',
      cancelText: 'Not now',
    });
    if (!confirmed || !currentWork) return;
    try {
      await flushActiveChapter();
      await save(saveStatusFor(currentWork.status));
    } catch {
      showToast("Couldn't save. Please try again.", 'danger');
      return;
    }
    history.push(ROUTES.PREMIUM);
  };

  const handleExport = async () => {
    if (isLimited) {
      await offerPremium('Export is part of Premium', 'Premium lets you export to PDF, Word and plain text.');
      return;
    }
    const format = await askFor({
      header: 'Export this work',
      choices: EXPORT_FORMATS.map(f => ({ value: f.value, label: f.label })),
      selected: 'pdf',
      confirmText: 'Export',
    });
    if (!format) return;

    await flushActiveChapter();
    // A long work is exported whole, not just the chapter currently open.
    const body = isLongWork
      ? chapters
          .map((c, i) => `<h3>${escapeHtml(chapterLabel(c, i))}</h3>${
            c.id === activeChapter?.id ? chapterDraft : (c.content ?? '')}`)
          .join('')
      : config.showToolbar
        ? (currentWork?.content ?? '')
        : plainToHtml(currentWork?.content ?? '');

    const cover = currentWork?.coverImageUrl;
    try {
      const { coverAdded } = await exportWork(
        currentWork?.title || 'Untitled', body, format as ExportFormat, cover);
      if (cover && !coverAdded && format !== 'txt') {
        showToast("Exported, but the cover image couldn't be loaded", 'warning');
      }
    } catch {
      showToast("Couldn't export. Please try again.", 'danger');
    }
  };

  /**
   * Validation, preview, byte progress and retry all live in the hook, so the
   * page only has to say where the file goes and what to do with the URL.
   *
   * Failures stay inside the drop target rather than going out as a toast: a
   * toast that has already faded leaves nothing to retry from.
   */
  const coverUpload = useFileUpload({
    path: () => getStoragePath.workCover(workId),
    maxBytes: COVER_MAX_BYTES,
    onUploaded: url => setCoverImage(url),
  });

  const handleRemoveCover = async () => {
    const confirmed = await askConfirm({
      header: 'Remove this cover image?',
      message: 'The work will fall back to a placeholder on the timeline.',
      confirmText: 'Remove',
      destructive: true,
    });
    if (confirmed) {
      setCoverImage('');
      // Clears the local preview too, which would otherwise keep showing the
      // image the user just removed.
      coverUpload.reset();
    }
  };

  /**
   * One save for both states, because they are the same act: keep my work. What
   * differs is the status it must keep. A draft stays a draft, and a published
   * work stays published; it was the single "Save Draft" that quietly pulled
   * live work back to a draft. A draft asks first, as it always did; a live
   * work does not, since nothing about who can see it is changing.
   */
  const handleSave = async () => {
    if (!currentWork) return;
    if (!isLive) {
      const confirmed = await askConfirm({
        header: 'Save as draft?',
        message: 'Your changes will be saved as a draft. You can publish later.',
        confirmText: 'Save Draft',
      });
      if (!confirmed) return;
    }
    try {
      await flushActiveChapter();
      await save(saveStatusFor(currentWork.status));
      showToast(isLive ? 'Changes saved' : 'Draft saved', 'success');
    } catch {
      showToast("Couldn't save. Please try again.", 'danger');
    }
  };

  // Takes a work back out of feeds, the marketplace and the author's profile. The
  // text is kept; only visibility changes. Deliberate and confirmed, and never
  // reachable by tapping an ordinary save.
  const handleUnpublish = async () => {
    const confirmed = await askConfirm({
      header: 'Unpublish this work?',
      message: 'It will leave feeds, the marketplace and your profile, and become a draft again. ' +
        'Your text is kept, and you can publish it again any time.',
      confirmText: 'Unpublish',
      cancelText: 'Keep it live',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await flushActiveChapter();
      await save('draft');
      showToast('Moved back to drafts', 'success');
    } catch {
      showToast("Couldn't unpublish. Please try again.", 'danger');
    }
  };

  // The confirm step is the publish modal itself, which also collects the price.
  // Afterwards the author lands on the work as a reader sees it, with a message,
  // rather than on Home with no sign it happened. `replace`, so Back leads to
  // wherever they came from and not into the editor they just left.
  const handlePublish = async (pricing: PublishPricing) => {
    const wasLive = isLive;
    setPublishOpen(false);
    try {
      await flushActiveChapter();
      await publish(pricing);
    } catch {
      showToast(wasLive ? "Couldn't update the price. Please try again."
        : "Couldn't publish. Please try again.", 'danger');
      return;
    }
    showToast(wasLive ? 'Price updated' : 'Published. Your work is live', 'success');
    history.replace(ROUTES.READ_WORK.replace(':workId', workId));
  };

  // `useUsers` re-derives the profiles from the stored ids, so this only needs
  // to update the work itself.
  const handleCollaboratorsSaved = (users: User[]) => setCollaborators(users.map(u => u.id));

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <div className="flex items-center gap-2 px-4 py-2">
            <IconButton icon={chevronBackOutline} label="Go back" onClick={() => history.goBack()} />
            <input
              value={currentWork?.title ?? ''}
              onChange={e => updateTitle(e.target.value)}
              aria-label="Work title"
              placeholder="Untitled"
              className="flex-1 min-w-0 text-center font-display font-semibold text-lg bg-transparent focus:outline-none" />
            <IconButton icon={sparklesOutline} label="Wilde AI" onClick={() => setAiOpenOn('muse')} />
            {/* The cover strip below is now always present and is itself the
                picker, so a header button would be a second way to do the same
                thing — and one that can't be dropped onto. */}
            {EXPORT_ENABLED && (
              <IconButton icon={downloadOutline} label="Export" onClick={handleExport} />
            )}
          </div>
          {/* Says what state the work is in, and offers the two things that only
              make sense once it is live: see it as readers do, or take it down. */}
          {isLive && (
            <div className="flex items-center gap-3 px-4 py-2 border-t border-wilde-border text-[13px]">
              <span className="flex items-center gap-1.5 font-semibold text-brand">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
                Published
              </span>
              <span className="hidden sm:inline text-wilde-muted truncate">Readers see your saved version</span>
              <span className="ml-auto flex items-center gap-1 shrink-0">
                <button type="button"
                  onClick={() => history.push(ROUTES.READ_WORK.replace(':workId', workId))}
                  className="rounded-full px-3 py-1.5 font-semibold active:bg-wilde-subtle
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong">
                  View
                </button>
                <button type="button" onClick={handleUnpublish} disabled={isSaving}
                  className="rounded-full px-3 py-1.5 font-semibold text-fmt-artwork active:bg-wilde-subtle
                    disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong">
                  Unpublish
                </button>
              </span>
            </div>
          )}
          {/* Shows what the timeline card will use, so the choice is verifiable
              here rather than only after publishing. Kept on screen even with no
              cover set: a drop target the user can't see isn't one they'll use. */}
          {type !== 'artwork' && (
            <div className="px-4 py-2 border-t border-wilde-border">
              <UploadDropzone
                variant="strip"
                label="cover image"
                upload={coverUpload}
                currentUrl={currentWork?.coverImageUrl}
                // The licence reminder sits here, where the file is chosen,
                // rather than only in the Terms. An image found through a
                // search is almost never free to use, and the moment to say so
                // is before the upload, not in a takedown notice afterwards.
                hint="Drag an image here, or tap — it becomes the timeline thumbnail. Use only images you own or are licensed to use"
                doneHint="Added — save or publish to keep it"
                onRemove={hasCover ? handleRemoveCover : undefined} />
            </div>
          )}
          {wordLimit !== null && (
            <div className="flex items-center gap-3 px-4 py-2 border-t border-wilde-border text-[13px]">
              <p role="status" className={wordCount >= wordLimit ? 'font-semibold text-fmt-artwork' : 'text-wilde-muted'}>
                {wordCount >= wordLimit
                  ? `Free limit reached: ${wordCount.toLocaleString()} of ${wordLimit.toLocaleString()} words. You can still edit and save.`
                  : `${wordCount.toLocaleString()} of ${wordLimit.toLocaleString()} free words`}
              </p>
              {wordCount >= wordLimit * 0.9 && (
                <button type="button"
                  onClick={() => offerPremium('Keep writing', 'Premium removes the word limit on every work.')}
                  className="ml-auto shrink-0 rounded-full px-3 py-1.5 font-semibold text-brand active:bg-wilde-subtle">
                  Get Premium
                </button>
              )}
            </div>
          )}
          {collaboratorProfiles.length > 0 && (
            <button onClick={() => history.push(ROUTES.COLLABORATION.replace(':workId', workId))}
              className="flex items-center gap-1 px-4 py-2 border-t border-wilde-border w-full">
              {collaboratorProfiles.map(u => (
                <Avatar key={u.id} name={u.displayName} src={u.photoURL} size="sm" />
              ))}
              <span className="text-xs text-wilde-muted ml-1">
                {collaboratorProfiles.length} collaborator{collaboratorProfiles.length > 1 ? 's' : ''}
              </span>
            </button>
          )}
        </IonToolbar>
      </IonHeader>

      <IonContent>
        {/* Room under the text, so the floating button never sits on the last line. */}
        <div className={`p-4 h-full ${type === 'artwork' ? '' : 'pb-20'}`}>
          {type === 'artwork' ? (
            <div className="flex flex-col gap-4">
              <UploadDropzone
                label="artwork"
                upload={coverUpload}
                currentUrl={currentWork?.coverImageUrl}
                hint={`JPG, PNG or WebP · up to ${formatBytes(COVER_MAX_BYTES)} · only images you own or are licensed to use`}
                doneHint="Added — save or publish to keep it"
                onRemove={hasCover ? handleRemoveCover : undefined} />
              {/* The title input above is named; this is the body. Without a
                  name a screen reader reaches the main writing surface and
                  announces an unlabelled text box. */}
              <textarea
                aria-label="Description"
                className="w-full text-sm leading-relaxed resize-none focus:outline-none min-h-24"
                placeholder={config.placeholder}
                value={currentWork?.content ?? ''}
                onChange={handleTextareaChange} />
            </div>
          ) : config.showToolbar ? (
            <>
              {isLongWork && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 border-b border-wilde-border">
                  {chapters.map((c, i) => (
                    <span key={c.id} className="flex items-center shrink-0">
                      <button onClick={() => handleSelectChapter(c.id)}
                        aria-current={c.id === activeChapter?.id}
                        className={'text-xs px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ' +
                          (c.id === activeChapter?.id
                            ? 'bg-wilde-black text-wilde-on-ink'
                            : 'border border-wilde-border')}>
                        {chapterLabel(c, i)}
                      </button>
                      {chapters.length > 1 && c.id === activeChapter?.id && (
                        <IconButton icon={trashOutline} label="Delete chapter" side="bottom"
                          className="!min-w-8 !min-h-8 !text-sm"
                          onClick={() => handleDeleteChapter(c.id)} />
                      )}
                    </span>
                  ))}
                  <IconButton icon={addOutline} label="Add chapter" side="bottom"
                    className="!min-w-9 !min-h-9 !text-base shrink-0"
                    onClick={handleAddChapter} />
                </div>
              )}
              {!isLongWork && config.sectionLabel && (
                <h3 className="font-bold text-sm mb-2">{config.sectionLabel}</h3>
              )}
              <RichTextEditor ref={editorRef}
                // Remounting on chapter change resets the contentEditable buffer,
                // which otherwise keeps the previous chapter's DOM.
                key={isLongWork ? activeChapter?.id : 'single'}
                className={`w-full min-h-full pb-20 ${bodySize} focus:outline-none ${config.font}`}
                placeholder={config.placeholder}
                value={editorValue}
                onChange={handleEditorChange} />
            </>
          ) : (
            <textarea
              aria-label={isLongWork && activeChapter ? `Chapter: ${activeChapter.title}` : 'Your writing'}
              className={`w-full h-full ${bodySize} resize-none focus:outline-none ${config.font}`}
              placeholder={config.placeholder}
              value={editorValue}
              onChange={handleTextareaChange} />
          )}
        </div>
        {type !== 'artwork' && (
          <button type="button" slot="fixed" onClick={() => setAiOpenOn('spark')}
            className="right-4 bottom-4 flex items-center gap-2 rounded-full bg-wilde-black text-wilde-on-ink
              px-4 py-3 text-sm font-semibold shadow-lg focus-visible:outline-none focus-visible:ring-2
              focus-visible:ring-brand-strong">
            <IonIcon icon={sparklesOutline} aria-hidden="true" />
            Unblock Me
          </button>
        )}
      </IonContent>

      <IonFooter>
        <IonToolbar>
          {config.showToolbar && <FormattingToolbar editor={editorRef} />}
          {/* Saving mid-upload would persist the work without the cover URL the
              user is watching arrive, so both writes wait for it. */}
          <div className="flex gap-2 p-4 text-center">
            <button onClick={handleSave} disabled={isSaving || coverUpload.isBusy}
              className="flex-1 border border-wilde-border rounded-full py-3 text-[15px] font-semibold disabled:opacity-50">
              {isLive ? 'Save changes' : 'Save Draft'}
            </button>
            <button onClick={() => setPickerOpen(true)}
              className="flex-1 border border-wilde-border rounded-full py-3 text-[15px] font-semibold">
              Collaborate
            </button>
            <button onClick={() => setPublishOpen(true)} disabled={isSaving || coverUpload.isBusy}
              className="flex-1 bg-wilde-black text-wilde-on-ink rounded-full py-3 text-[15px] font-semibold disabled:opacity-50">
              {isLive ? 'Price' : 'Publish'}
            </button>
          </div>
        </IonToolbar>
      </IonFooter>

      <CollaboratorPickerModal
        isOpen={isPickerOpen}
        onClose={() => setPickerOpen(false)}
        initialSelectedIds={currentWork?.collaborators ?? []}
        onSave={handleCollaboratorsSaved} />

      <PublishModal
        isOpen={isPublishOpen}
        onClose={() => setPublishOpen(false)}
        currentPrice={currentWork?.price}
        currentCurrency={currentWork?.currency}
        isPublishing={isSaving}
        isLive={isLive}
        onConfirm={handlePublish} />

      <AiPromptModal
        // A new work starts with an empty panel.
        key={workId}
        openOn={aiOpenOn}
        onClose={() => setAiOpenOn(null)}
        workType={type}
        writing={writingForAi()} />
    </IonPage>
  );
};

export default WritingStudioPage;
