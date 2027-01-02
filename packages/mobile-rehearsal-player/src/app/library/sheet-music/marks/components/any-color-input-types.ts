export type AnyColorInputProps = {
  color: string;
  /** Each color the picker passes over while it is open. */
  onChange: (color: string) => void;
  /** The field got or lost the keyboard's focus, which it can't show itself. */
  onFocusChange: (isFocused: boolean) => void;
  /** The picker was closed or its choice made. */
  onDone: () => void;
};
