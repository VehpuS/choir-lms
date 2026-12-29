import { escape } from 'es-toolkit/compat';

const CODE_PATTERN = /`([^`]+)`/g;
/** An address in a sentence, without the full stop that ends it. */
const ADDRESS_PATTERN = /https:\/\/[^\s<]*[\w/]/g;

/**
 * Text for HTML. Words in backquotes are the controls' own labels (`escape`
 * leaves the backquotes), and addresses become links.
 */
export const inlineHtml = (text: string) =>
  escape(text)
    .replace(/&#39;/g, "'")
    .replace(CODE_PATTERN, '<b>$1</b>')
    .replace(
      ADDRESS_PATTERN,
      (address) => `<a href="${address}">${address}</a>`,
    );

export const linkHtml = (href: string, text: string) =>
  `<a href="${href}">${escape(text)}</a>`;
