/** Whether the page is hidden (a locked phone, another tab); false off web. */
export const isPageHidden = () => {
  const pageScope = globalThis as unknown as {
    document?: { visibilityState?: string };
  };

  return pageScope.document?.visibilityState === 'hidden';
};
