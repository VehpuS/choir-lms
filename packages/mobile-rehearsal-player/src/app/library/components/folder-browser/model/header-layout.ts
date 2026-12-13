/**
 * Below this window height the search field and the extras under the
 * breadcrumb (recent chips) fold behind a `Search` button, so a fixed-height
 * picker keeps at least four rows in view (design Risks: small phones).
 */
export const COMPACT_HEADER_MAX_WINDOW_HEIGHT = 640;

export type FolderBrowserHeaderLayout = {
  showExtras: boolean;
  showSearch: boolean;
  /** The `Search` button in the navigation bar that unfolds them. */
  showToggle: boolean;
};

export const resolveFolderBrowserHeaderLayout = (options: {
  canSearch: boolean;
  /** The user unfolded the header with the `Search` button. */
  isExpanded: boolean;
  /** A search is running; its field stays in view. */
  isSearching: boolean;
  windowHeight: number;
}): FolderBrowserHeaderLayout => {
  const isCompact = options.windowHeight < COMPACT_HEADER_MAX_WINDOW_HEIGHT;

  if (!isCompact) {
    return {
      showExtras: true,
      showSearch: options.canSearch,
      showToggle: false,
    };
  }

  const isOpen = options.isExpanded || options.isSearching;

  return {
    showExtras: isOpen,
    showSearch: options.canSearch && isOpen,
    showToggle: true,
  };
};
