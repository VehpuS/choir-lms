/**
 * `Show original track` reveals a row in the Tracks view, so a search query or
 * tag filter that could hide that row is cleared first (composite-tracks
 * follow-up F.3). Nothing is cleared when nothing narrows the list.
 */
export const shouldClearSearchForTrackReveal = (state: {
  activeSearchQuery: string | null;
  searchInputValue: string;
  selectedTagFilterCount: number;
}): boolean =>
  state.activeSearchQuery !== null ||
  state.searchInputValue.trim() !== '' ||
  state.selectedTagFilterCount > 0;
