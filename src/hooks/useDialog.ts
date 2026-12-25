import { useIonAlert } from '@ionic/react';

/**
 * Promise-shaped wrappers around `IonAlert`, replacing SweetAlert2.
 *
 * Ionic's alert is callback-based, which would turn every former
 * `const result = await Swal.fire(...)` into a nest of handlers. These keep the
 * original straight-line shape:
 *
 *   if (!(await confirm({ header: 'Delete this draft?' }))) return;
 *
 * Dismissal is resolved exactly once. Tapping the backdrop or pressing Escape
 * fires `onDidDismiss` without any button handler having run, so each helper
 * settles there too — otherwise the promise would hang forever and the caller
 * would sit waiting on an answer that never comes.
 */

interface ConfirmOptions {
  /** The question. Keep it short — it is the alert's bold line. */
  header: string;
  /** Optional detail under the header. */
  message?: string;
  /** Defaults to "OK". */
  confirmText?: string;
  /** Defaults to "Cancel". */
  cancelText?: string;
  /**
   * Marks the action as destructive. On iOS this renders the button in red,
   * which is the only affordance the former SweetAlert `icon: 'warning'` had.
   */
  destructive?: boolean;
}

export interface PromptChoice {
  value: string;
  label: string;
}

interface PromptOptions {
  header: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  /**
   * Offer a fixed set of options instead of a free-text field.
   *
   * Ionic has no `select` input — a radio list is its equivalent, and it reads
   * better on a phone than a dropdown does.
   */
  choices?: PromptChoice[];
  /** Free-text only: the placeholder, and the starting value. */
  placeholder?: string;
  initialValue?: string;
  /** Pre-selected choice, or the default for free text. */
  selected?: string;
}

/** Asks a yes/no question. Resolves false on cancel, backdrop tap or Escape. */
export const useConfirm = () => {
  const [presentAlert] = useIonAlert();

  return ({
    header, message, confirmText = 'OK', cancelText = 'Cancel', destructive = false,
  }: ConfirmOptions) => new Promise<boolean>((resolve) => {
    let settled = false;
    const settle = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    presentAlert({
      header,
      message,
      backdropDismiss: true,
      buttons: [
        { text: cancelText, role: 'cancel', handler: () => settle(false) },
        {
          text: confirmText,
          role: destructive ? 'destructive' : 'confirm',
          handler: () => settle(true),
        },
      ],
      onDidDismiss: () => settle(false),
    });
  });
};

/**
 * Asks for a value — free text, or one of `choices`.
 *
 * Resolves `null` when cancelled, so an empty string stays distinguishable
 * from "they backed out", which matters for the optional suspension reason.
 */
export const usePrompt = () => {
  const [presentAlert] = useIonAlert();

  return ({
    header, message, confirmText = 'OK', cancelText = 'Cancel',
    choices, placeholder, initialValue, selected,
  }: PromptOptions) => new Promise<string | null>((resolve) => {
    let settled = false;
    const settle = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const inputs = choices
      ? choices.map(choice => ({
        type: 'radio' as const,
        label: choice.label,
        value: choice.value,
        checked: choice.value === selected,
      }))
      : [{
        type: 'text' as const,
        placeholder,
        value: initialValue ?? '',
      }];

    presentAlert({
      header,
      message,
      inputs,
      backdropDismiss: true,
      buttons: [
        { text: cancelText, role: 'cancel', handler: () => settle(null) },
        {
          text: confirmText,
          role: 'confirm',
          /**
           * A radio alert hands back the chosen value; a text alert hands back
           * an array of its field values. `undefined` means a radio list with
           * nothing selected, which is a cancel in everything but name.
           */
          handler: (value: string | string[]) => {
            if (choices) {
              settle(typeof value === 'string' ? value : null);
            } else {
              settle(Array.isArray(value) ? (value[0] ?? '') : '');
            }
          },
        },
      ],
      onDidDismiss: () => settle(null),
    });
  });
};
