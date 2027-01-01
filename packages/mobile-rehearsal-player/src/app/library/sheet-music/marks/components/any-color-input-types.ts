export type AnyColorInputProps = {
  color: string;
  /** Each color the picker passes over while it is open. */
  onChange: (color: string) => void;
  /** The picker was closed or its choice made. */
  onDone: () => void;
};
