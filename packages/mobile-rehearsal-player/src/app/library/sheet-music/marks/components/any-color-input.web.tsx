import { createElement, useEffect, useRef } from 'react';

import type { AnyColorInputProps } from './any-color-input-types';

type ColorField = {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};
type ColorFieldEvent = {
  target: { matches(selector: string): boolean; value: string };
};

// Lies unseen over the swatch that stands for it, which shows the color and the
// focus ring.
const FIELD_STYLE = {
  border: 0,
  cursor: 'pointer',
  height: '100%',
  inset: 0,
  margin: 0,
  opacity: 0,
  padding: 0,
  position: 'absolute',
  width: '100%',
};

/**
 * The browser's own color picker. It must stay mounted while it is open:
 * an iPhone closes the picker when its field goes away.
 */
export const AnyColorInput = ({
  color,
  onChange,
  onDone,
  onFocusChange,
}: AnyColorInputProps) => {
  const field = useRef<ColorField | null>(null);
  const latestDone = useRef(onDone);

  latestDone.current = onDone;

  useEffect(() => {
    const element = field.current;
    const finish = () => latestDone.current();

    // React's own `onChange` is the browser's `input`; `change` is the end.
    element?.addEventListener('change', finish);

    return () => element?.removeEventListener('change', finish);
  }, []);

  return createElement('input', {
    'aria-label': 'Choose any color',
    onBlur: () => onFocusChange(false),
    onChange: (event: ColorFieldEvent) => onChange(event.target.value),
    // Only from the keyboard, as the browser rings its own buttons.
    onFocus: (event: ColorFieldEvent) =>
      onFocusChange(event.target.matches(':focus-visible')),
    ref: field,
    style: FIELD_STYLE,
    type: 'color',
    value: color,
  } as object);
};
