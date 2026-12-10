import React, { useState } from 'react';
import { IonIcon } from '@ionic/react';
import { eyeOffOutline, eyeOutline } from 'ionicons/icons';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>;

/** A password field with a button that shows or hides what has been typed. */
const PasswordInput: React.FC<Props> = ({ className = '', ...props }) => {
  const [isShown, setShown] = useState(false);
  const label = isShown ? 'Hide password' : 'Show password';

  return (
    <div className="relative">
      <input {...props} type={isShown ? 'text' : 'password'}
        // A shown password must not be "corrected" or capitalised by the keyboard.
        autoCapitalize="none" autoCorrect="off" spellCheck={false}
        className={`w-full pr-12 ${className}`} />
      <button type="button" onClick={() => setShown(s => !s)}
        aria-label={label} aria-controls={props.id}
        className="absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-md
          text-lg text-wilde-muted focus-visible:outline-none focus-visible:ring-2
          focus-visible:ring-brand-strong">
        <IonIcon icon={isShown ? eyeOffOutline : eyeOutline} aria-hidden="true" />
      </button>
    </div>
  );
};

export default PasswordInput;
