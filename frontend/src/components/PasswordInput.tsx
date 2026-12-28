// A password box with a button that shows or hides what was typed.
import { useState, type ComponentProps } from 'react';
import { Icon } from './Icon';

export function PasswordInput(props: Omit<ComponentProps<'input'>, 'type'>) {
  const [shown, setShown] = useState(false);
  return (
    <span className="password-box">
      {/* While shown it is a text box, so spell checkers are kept away from it. */}
      <input {...props} type={shown ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" />
      <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>
        <Icon name={shown ? 'eye-off' : 'eye'} />
      </button>
    </span>
  );
}
