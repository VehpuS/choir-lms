import { appTheme } from '../../app/utils/theme';

const { colors } = appTheme;

/** One column of at most 40 rem, clear of the notch and the home indicator. */
const column = () => {
  const side = (edge: 'left' | 'right') =>
    `max(1.25rem, env(safe-area-inset-${edge}), calc((100% - 40rem) / 2))`;

  return `padding: max(1.5rem, env(safe-area-inset-top)) ${side('right')}
    max(1.5rem, env(safe-area-inset-bottom)) ${side('left')};`;
};

/**
 * The text's own styles, in the app's colours. Sizes are in rem, so they follow
 * the reader's text size. `scope` is the text's container.
 */
const renderTextStyles = (scope: string) => `
${scope} {
  box-sizing: border-box;
  color: ${colors.textSecondary};
  font: 1rem/1.5 system-ui, sans-serif;
  overflow-wrap: anywhere;
  ${column()}
}
${scope} :is(h1, h2, b) {
  color: ${colors.text};
  font-weight: 500;
}
${scope} h1 {
  font-size: 1.75rem;
  line-height: 1.2;
  margin: 0;
}
${scope} h2 {
  font-size: 1.125rem;
  margin: 1.5rem 0 0.5rem;
}
${scope} :is(ul, ol) {
  margin: 0;
  padding-left: 1.5rem;
}
${scope} a {
  color: ${colors.accentText};
}
`;

/**
 * The description inside the app's mount point. The page body does not scroll
 * in this app, so the description does. It opens on a calm first screen (the
 * icon, the name and one line) with the rest below, and fades in after a
 * moment, so a quick start shows no flash of it.
 */
export const renderDescriptionStyles = () => `${renderTextStyles(
  '#root > .agent-docs',
)}
#root > .agent-docs {
  animation: agent-docs-show 200ms ease-out 400ms backwards;
  flex: 1;
  height: 100%;
  min-width: 0;
  overflow-y: auto;
}
@keyframes agent-docs-show {
  from {
    opacity: 0;
  }
}
.agent-docs-start {
  align-items: center;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  justify-content: center;
  min-height: calc(100% - 1.5rem);
  padding-bottom: 3rem;
  text-align: center;
}
.agent-docs-start img {
  border-radius: 16px;
}
.agent-docs-start p {
  margin: 0;
  max-width: 22rem;
  text-wrap: balance;
}
.agent-docs-start .agent-docs-status {
  color: ${colors.textMuted};
}
#root > .agent-docs .agent-docs-links {
  list-style: none;
  padding: 0;
}
.agent-docs-links a {
  align-items: center;
  display: inline-flex;
  min-height: 44px;
}
`;

/** A page of its own, which scrolls as any page does. */
export const renderDocumentStyles = () => `
html {
  background: ${colors.bg};
  color-scheme: dark;
}
body {
  margin: 0;
}
${renderTextStyles('main')}
main li + li {
  margin-top: 0.5rem;
}
nav a {
  align-items: center;
  display: inline-flex;
  min-height: 44px;
}
`;
