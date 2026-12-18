# mobile-library-organization Specification

## Purpose

TBD - created by archiving change streamline-mobile-rehearsal-ux. Update Purpose after archive.

## Requirements

### Requirement: App-owned library search is available as a dedicated search function

The system SHALL provide a dedicated app-library search function for saved rehearsal entities that is separate from Google Drive discovery search.

#### Scenario: Library search returns saved entities only

- **WHEN** a user runs app-library search
- **THEN** the system returns only app-owned saved entities such as tracks, loops, playlists, folders, and tags

#### Scenario: Library search supports quick filtering

- **WHEN** a user narrows app-library search
- **THEN** the system supports context-relevant filter controls so users can quickly reduce large result sets
- **AND** the `Show` filter section appears only when the active Library view is `Files`
- **AND** the `Tracks`, `Loops`, and `Playlists` views do not repeat a `Show` filter for their own entity type

#### Scenario: Library search highlights matched query text in results

- **WHEN** a user runs app-library search with an active non-empty query
- **THEN** each matching library result highlights the text segments that matched the query
- **AND** highlighted segments refresh when filters or query text change so visual emphasis matches the current result set

#### Scenario: Files search defaults to the current folder scope

- **WHEN** a user opens Library search while Files is the active Library view
- **THEN** the search defaults to the currently browsed folder subtree context
- **AND** the visible search scope makes that current-folder context explicit

#### Scenario: Files search can broaden to all Files

- **WHEN** a user changes Files search scope from the current folder to `All Files`
- **THEN** search results can include matching saved items outside the currently browsed folder path
- **AND** the visible search scope updates immediately so users know the search corpus changed

#### Scenario: All Files results show containing location context

- **WHEN** Files search returns matches outside the currently visible folder list
- **THEN** each such result shows supporting location metadata for its containing folder path
- **AND** users do not need to open the item first just to understand where it lives in the file tree

#### Scenario: Show and Tags filters apply to plain Files browsing, not only during search

- **WHEN** a user selects a non-default `Show` entity-type filter or one or more `Tags` filters while Files is the active Library view and no search query is active
- **THEN** the system filters the current folder's visible track, loop, and playlist rows to only those matching the selected filter(s)
- **AND** the active `Sort` mode continues to apply on top of the filtered rows
- **AND** a stale `Show` or `Tags` selection cannot silently have no effect merely because no search is running

#### Scenario: Folders remain reachable while a Show or Tags filter narrows plain Files browsing

- **WHEN** a `Show` or `Tags` filter is active while plain-browsing Files
- **THEN** the system keeps a subfolder visible in the current listing if it recursively contains at least one item matching the active filter(s), or if the subfolder's own tags match the active `Tags` filter
- **AND** the system hides a subfolder that meets neither condition
- **AND** a subfolder that remains visible still opens and lists its own contents under the same active filter(s)

#### Scenario: Active filter state remains visible after closing the filter popover

- **WHEN** a user selects a non-default `Show` filter value or one or more `Tags` filters and then closes the filter popover
- **THEN** the system continues to indicate that a filter is active, via a small indicator on the filter control itself and via a summary control shown in the browse view
- **AND** this indication is shown regardless of which Library view is currently active, since the underlying filter selection is shared across views
- **AND** selecting the summary control reopens the filter popover

#### Scenario: The search toggle's active-state indication matches the filter toggle's pattern

- **WHEN** a user opens or closes Library search
- **THEN** the search toggle control's filled/active visual state reflects only whether the search bar is currently open
- **AND** this matches how the filter toggle control's filled/active visual state reflects only whether the filter popover is currently open, independent of whether a filter is active (a filter being active is instead shown via a separate small indicator on the control, not via its filled state)

#### Scenario: The active-filters summary chip reflects a non-default tag match mode

- **WHEN** two or more `Tags` filters are selected and the tag match mode is set to `Any`
- **THEN** the active-filters summary chip's tag-count segment is suffixed to indicate `Any` matching (for example, `2 tags (any)`)
- **AND** when the tag match mode is at its default `All` value, the chip's tag-count segment is unchanged from its existing form (for example, `2 tags`), with no suffix

### Requirement: Library entities support tag-based organization

The system SHALL support tags for app-owned library entities so users can organize rehearsal material by choir part, context, or practice intent.

#### Scenario: Assign tags to saved entities

- **WHEN** a user edits a saved track, loop, or playlist organization metadata
- **THEN** the system allows adding and removing tags without affecting playback semantics

#### Scenario: Tag edits follow the underlying saved entity across file links

- **WHEN** a user edits tags from any Files row or dedicated entity view for a saved track, loop, or playlist
- **THEN** the system updates the underlying saved entity metadata
- **AND** every file link that points to that entity reflects the updated tags

#### Scenario: Folder tags remain local to the folder node

- **WHEN** a user edits tags for a folder in Files
- **THEN** the system updates that folder node's own tags
- **AND** the change does not modify tags on linked tracks, loops, playlists, or other folders

#### Scenario: Loops remain independently taggable in track-context-first browsing

- **WHEN** default Library browsing reaches a loop through its parent track context
- **THEN** the system still allows tags to be assigned directly to that loop
- **AND** the loop keeps those tags when shown in search, tag, or folder results

#### Scenario: Filter by one or more tags matches all selected tags by default

- **WHEN** a user selects one or more tags in library organization controls and has not changed the tag match mode from its default
- **THEN** the system filters visible saved entities to those that carry every selected tag
- **AND** this filtering applies whether or not a library search query is currently active

#### Scenario: A tag match-mode control lets a user broaden filtering to any selected tag

- **WHEN** one or more tags are selected in library organization controls
- **THEN** the system offers a control to switch the tag match mode between `All` (every selected tag must be present) and `Any` (at least one selected tag must be present)
- **AND** switching to `Any` immediately filters visible saved entities to those that carry at least one selected tag, everywhere the `Tags` filter already applies
- **AND** the tag match mode is a single setting shared across all selected tags, not an individual setting per tag

#### Scenario: Tag match mode is shared state, not reset by clearing search or switching views

- **WHEN** a user sets the tag match mode to `Any` and then switches the active Library view
- **THEN** the tag match mode remains `Any` for the still-selected tags in the new view
- **AND** clearing the active library search resets the tag match mode back to its default `All` value, the same way it already clears `selectedTagFilters`

#### Scenario: Saved tag edits persist and are reflected everywhere tags are shown

- **WHEN** a user commits tag edits for a track, loop, or playlist through the tag editor's save action
- **THEN** the saved tags persist across navigation and app sessions
- **AND** reopening the tag editor for that same entity shows the saved tags rather than an empty state
- **AND** the entity's tags are reflected in the Library `Tags` view's usage counts and in the Recents tag-usage-derived module without requiring an app restart

### Requirement: Library includes an explorer-style Files view for mixed saved entities

The system SHALL provide a unified Files view for app-owned library content that follows standard mobile file-explorer paradigms while preserving focused Tracks, Loops, and Playlists views.

#### Scenario: Files view presents standard explorer navigation chrome

- **WHEN** a user opens the Library Files view
- **THEN** the system shows a navigation bar with a back action to the parent folder and the current folder title
- **AND** the system shows a breadcrumb bar for the path from Files root to the current folder directly below that navigation bar
- **AND** breadcrumb segments are tappable so users can jump directly to any parent folder
- **AND** the breadcrumb bar scrolls horizontally when the full path is wider than the available screen width
- **AND** the system shows a persistent floating circular `+` create control at the lower trailing edge above bottom safe-area chrome while Files is active

#### Scenario: Files view renders one mixed-entity explorer list

- **WHEN** a user is browsing a folder in Files
- **THEN** the system renders subfolders, track links, loop links, and playlist links in one vertically scrolling list
- **AND** each row uses a leading entity-type icon, primary text, and a trailing more-options trigger
- **AND** the UI does not split the folder contents into separate cards or section panels by entity type

#### Scenario: Files row body uses explorer-style primary actions

- **WHEN** a user taps the row body for an item in Files
- **THEN** tapping a folder pushes the next folder level in the same explorer stack
- **AND** tapping a track or loop starts the existing playback behavior without navigating away from the current folder
- **AND** tapping a playlist opens the existing playlist detail with a visible back action to the originating Files folder context

#### Scenario: Files add action creates current-folder items

- **WHEN** a user opens the floating Files `+` create control from the current folder
- **THEN** the system offers `Create folder`, `Add tracks from Drive`, and `Create playlist`
- **AND** each action targets the currently visible folder

#### Scenario: Files add control follows the Google Drive floating-create pattern

- **WHEN** a user is browsing Library Files
- **THEN** the Files create control is rendered as a persistent floating circular `+` button instead of a header icon
- **AND** the control remains visible while the list scrolls
- **AND** the control stays above the tab bar and mini-player safe area rather than obscuring them

#### Scenario: Files create control does not obscure the current folder's last visible row

- **WHEN** the Files create control's screen position overlaps the vertical space of the current folder's last visible row
- **THEN** the system keeps that row's trailing more-options trigger fully reachable, either by reserving bottom list padding so no row renders underneath the control or by giving the control a hit region that never intercepts taps intended for row controls
- **AND** a tap in that region produces the same result regardless of small pixel-level differences in tap position — either it reliably activates the create control, or it reliably activates the row's own control, never an ambiguous mix of the two

#### Scenario: Dedicated entity views remain available inside Library

- **WHEN** a user wants to browse only tracks, only loops, or only playlists
- **THEN** the system provides a first-class Library view selector for the unified Files view and dedicated entity views
- **AND** switching views stays inside the Library context rather than routing through a separate destination
- **AND** each dedicated view preserves the current focused UX patterns for that entity type rather than forcing navigation through Files
- **AND** the selector is rendered as direct `Files`, `Tracks`, `Loops`, and `Playlists` buttons instead of large descriptive header copy

#### Scenario: Focused track browsing keeps saved loops visible while preserving track entry points

- **WHEN** a user is browsing a focused track-oriented Library view outside explicit search, tag, or folder result contexts
- **THEN** the system keeps a top-level Saved loops section available in that focused browse presentation
- **AND** tracks with loops expose a `View track loops` navigation affordance for parent-track-specific loop management

### Requirement: Files browse order is explicit and user-controlled

The system SHALL expose explicit Files sort controls so users can understand and change browse order in the unified explorer.

#### Scenario: Files exposes explicit sort options

- **WHEN** a user opens Files sort controls
- **THEN** the system offers `Name`, `Type`, `Date added`, and `Date opened`
- **AND** the default Files browse sort is `Name`

#### Scenario: Name sorting is case-insensitive

- **WHEN** Files is sorted by `Name`
- **THEN** the system compares visible names case-insensitively rather than treating case-only differences as distinct alphabetical groups

#### Scenario: Folders stay grouped first across Files sort modes

- **WHEN** a user changes Files sort mode
- **THEN** folder rows remain grouped before non-folder rows in the explorer list
- **AND** the active sort mode is applied within those folder and non-folder groups rather than interleaving folders arbitrarily with playable items

#### Scenario: Type sorting groups items by entity type after folders

- **WHEN** Files is sorted by `Type`
- **THEN** folders remain the leading group
- **AND** non-folder items are grouped by entity type after the folder group

#### Scenario: Date sorting is newest-first

- **WHEN** Files is sorted by `Date added` or `Date opened`
- **THEN** the most recently added or most recently opened items appear first within the active folder/file grouping

#### Scenario: Files search results respect the active sort mode

- **WHEN** a user is viewing Files search results
- **THEN** the visible result ordering continues to follow the currently selected Files sort mode after search filtering
- **AND** the app does not silently switch to a hidden alternate ordering model

### Requirement: Tracks, Loops, and Playlists browse order is explicit and user-controlled

The system SHALL expose explicit sort controls for the Tracks, Loops, and Playlists Library views so users can understand and change browse order in each dedicated view, using the same interaction pattern the Tags view's sort control already uses.

#### Scenario: Each dedicated view exposes explicit sort options

- **WHEN** a user opens the Tracks, Loops, or Playlists view
- **THEN** the system offers `Name` and `Date added` as sort fields for that view
- **AND** the default sort is `Name` ascending

#### Scenario: Name sorting is case-insensitive

- **WHEN** Tracks, Loops, or Playlists is sorted by `Name`
- **THEN** the system compares visible names case-insensitively rather than treating case-only differences as distinct alphabetical groups

#### Scenario: Date added sorting reflects when each entity was saved

- **WHEN** Tracks, Loops, or Playlists is sorted by `Date added`
- **THEN** the system orders visible items by the same underlying saved date Files' own `Date added` sort already uses for that entity type
- **AND** the user can toggle between ascending and descending order for that sort field

#### Scenario: Sort applies on top of active search results

- **WHEN** a user has an active search query while viewing Tracks, Loops, or Playlists
- **THEN** the visible, filtered result ordering continues to follow the currently selected sort field and direction for that view
- **AND** the app does not silently switch to a hidden alternate ordering model

#### Scenario: Sort selection does not persist across view switches

- **WHEN** a user changes sort field or direction in Tracks, Loops, or Playlists and then switches to a different Library view and back
- **THEN** the sort control for that view resets to its default (`Name` ascending)

### Requirement: Files organization separates file-tree nodes from underlying saved entities

The system SHALL represent Files hierarchy entries as file-tree nodes so saved tracks, loops, and playlists can behave like standard explorer items without losing their canonical app state.

#### Scenario: One underlying entity can appear in multiple folders

- **WHEN** a user files the same saved track, loop, or playlist in more than one folder
- **THEN** the system creates multiple file links that point to the same underlying entity
- **AND** editing the underlying entity remains visible through every file link

#### Scenario: Shared entity updates flow through all links while visible names stay local

- **WHEN** the underlying metadata for a saved track, loop, or playlist changes
- **THEN** every file link that points to that entity reflects the updated shared metadata such as tags or playback details
- **AND** each file link keeps its own optional visible-name override unless that specific link is renamed

#### Scenario: Renaming a file link affects only that visible pointer

- **WHEN** a user renames a track, loop, or playlist from the Files explorer
- **THEN** the system updates only that file link's visible name
- **AND** the underlying Drive path, saved entity identity, and other file links keep their existing names unless separately renamed
- **AND** different links to the same underlying entity may use different visible names at the same time

#### Scenario: Moving a file link changes its folder without changing the underlying entity

- **WHEN** a user chooses `Move to folder` for a track, loop, or playlist link
- **THEN** the system updates the file link's parent folder
- **AND** the underlying saved entity remains unchanged

#### Scenario: Delete from folder preserves the underlying entity while other links remain

- **WHEN** a user chooses `Delete from folder` for a track, loop, or playlist link in the current folder
- **AND** at least one other file link still points to the same underlying entity
- **THEN** the system deletes only the current file link from that folder context
- **AND** the underlying saved entity remains in the library

#### Scenario: Delete from folder on the last file link deletes the underlying entity

- **WHEN** a user chooses `Delete from folder` for the last remaining file link of a track, loop, or playlist
- **AND** the user explicitly confirms the deletion impact in the confirmation dialog
- **THEN** the system removes that file link
- **AND** the system also deletes the underlying saved entity from the library

#### Scenario: Saved entities always have a visible folder location

- **WHEN** a track, loop, or playlist is saved without an explicit destination folder
- **THEN** the system creates or keeps a file link for that entity in the Files root folder
- **AND** the entity remains visible in Files browsing and search surfaces
- **AND** the system does not allow an in-library entity to exist without at least one folder location

#### Scenario: Folder deletion from parent explains contents and last-link impact before confirmation

- **WHEN** a user chooses `Delete from folder` for a folder that is not empty
- **THEN** the system summarizes how many subfolders, track links, loop links, and playlist links will be removed
- **AND** the system reports how many underlying entities would be deleted because those links are their last remaining references
- **AND** the user can inspect the affected underlying entities before confirming deletion

#### Scenario: Folder rows can hold loops directly

- **WHEN** a folder contains one or more loop links
- **THEN** the Files view or a folder result view can display those loops directly without requiring navigation through the parent track first
- **AND** each loop still shows parent-track linkage

### Requirement: Files mutations follow standard explorer guardrails

The system SHALL enforce standard mobile file-explorer guardrails for copy, create, rename, and move operations.

#### Scenario: Create a copy creates another file link to the same underlying entity

- **WHEN** a user chooses `Create a copy` for a track, loop, or playlist link in Files
- **THEN** the system opens the same destination-picker pattern used by `Move to folder`
- **AND** confirming that flow creates a new file link to the same underlying entity without moving the original link

#### Scenario: Same-folder copy defaults to a case-insensitively unique Copy name

- **WHEN** a user creates a copy into the current folder
- **THEN** the system proposes a visible name with `Copy` appended
- **AND** if needed, the system adjusts that proposal until it is unique under case-insensitive same-parent comparison

#### Scenario: Names are unique case-insensitively within a parent folder

- **WHEN** a user creates, renames, copies, or moves a folder or file link into a parent folder
- **THEN** the system treats names that differ only by case as conflicting duplicates
- **AND** the change cannot be committed until the visible name is case-insensitively unique within that parent folder

#### Scenario: Folder moves cannot target the folder itself or its descendants

- **WHEN** a user moves a folder in Files
- **THEN** the system blocks choosing that folder itself or any of its descendant folders as the destination
- **AND** the user receives clear feedback that the target location is invalid

### Requirement: Files rows expose standard explorer operations

The system SHALL expose standard explorer operations through row-level overflow menus so users can manage folders and saved-entity links without leaving the current path context.

#### Scenario: Files actions reuse existing entity flows where available

- **WHEN** a user chooses `Edit tags`, `Add to playlist`, `Make loop`, `Play next`, or `Add to queue` from Files
- **THEN** the system reuses the same tag editor, playlist-selection flow, loop-builder flow, or queue-operation behavior already used elsewhere in Library for that underlying entity
- **AND** Files does not introduce a divergent file-only version of those flows

#### Scenario: Track links expose explorer and rehearsal operations

- **WHEN** a user opens the more-options menu for a track link in Files
- **THEN** the menu includes the shared saved-track actions defined by "Saved item menus are the same in every Library view apart from view-specific actions" (`Play next`, `Add to queue`, `Make loop`, `Add to playlist`, `Show in Add`, `Open in Google Drive`, `Edit tags`, and `Remove from library`) plus the Files link actions `Create a copy`, `Rename`, `Move to folder`, and `Delete from folder`
- **AND** the action-sheet presentation exposes a separate `Cancel` dismissal affordance

#### Scenario: Loop links expose shared loop operations

- **WHEN** a user opens the more-options menu for a loop link in Files
- **THEN** the menu includes the shared saved-loop actions (`Play next`, `Add to queue`, `Add to playlist`, `Edit loop`, `Edit tags`, and `Remove from library`) plus the Files link actions `Create a copy`, `Rename`, `Move to folder`, and `Delete from folder`
- **AND** the action-sheet presentation exposes a separate `Cancel` dismissal affordance

#### Scenario: Files queue actions keep existing playback continuity behavior

- **WHEN** a user chooses `Play next` or `Add to queue` from a track or loop link in Files
- **THEN** the system preserves the same active-queue update behavior used on other queue-capable library surfaces
- **AND** the action does not interrupt the current playback item
- **AND** when playback is currently standalone, the action can still promote that session into the transient queue model defined elsewhere in this change

#### Scenario: Playlist links expose shared organization operations

- **WHEN** a user opens the more-options menu for a playlist link in Files
- **THEN** the menu includes the shared saved-playlist actions (`Add items`, `Edit tags`, and `Remove from library`) plus the Files link actions `Create a copy`, `Rename`, `Move to folder`, and `Delete from folder`
- **AND** the action-sheet presentation exposes a separate `Cancel` dismissal affordance

#### Scenario: Folder rows expose shared file operations

- **WHEN** a user opens the more-options menu for a folder in Files
- **THEN** the menu includes `Edit tags`, `Rename`, `Move to folder`, and `Delete from folder`
- **AND** the action-sheet presentation exposes a separate `Cancel` dismissal affordance

#### Scenario: Rename and move act on the visible file node or link

- **WHEN** a user chooses `Rename` or `Move to folder` from a Files overflow menu
- **THEN** the system prompts for the new visible name or destination folder before applying the change
- **AND** track, loop, and playlist rename or move changes only the current file link, not the underlying entity or sibling links
- **AND** folder rename or move updates the folder node itself without rewriting metadata on linked tracks, loops, or playlists

#### Scenario: Delete from folder confirms pointer-versus-entity impact

- **WHEN** a user chooses `Delete from folder` for a file link in Files
- **THEN** the system asks for confirmation before applying the removal
- **AND** if other file links remain, the confirmation explains that only the current pointer will be removed
- **AND** if the current link is the last remaining file link, the confirmation explains that the underlying saved entity will also be deleted from the library
- **AND** last-link deletion does not proceed unless the user explicitly confirms that library-level deletion impact

### Requirement: Track-level remove from library is always available and dependency-aware

The system SHALL keep track-level `Remove from library` available from track contexts regardless of active playback or existing organization references, and SHALL require an explicit impact-aware confirmation before removal.

#### Scenario: Remove from library remains available during active playback and active references

- **WHEN** a user opens actions for a saved track that is currently playing, or one of whose loops or adjusted entities is currently playing, and that track has loops or adjusted entities, appears in folders, or appears in playlists
- **THEN** the track-level `Remove from library` action is still available
- **AND** the action is not hidden or disabled because of active playback or those references

#### Scenario: Remove from library confirmation summarizes all affected references

- **WHEN** a user chooses `Remove from library` for a saved track
- **THEN** the system shows a confirmation dialog before applying changes
- **AND** the confirmation summary lists affected dependent data including loops of that track, adjusted tracks and loops made from it, folder links, and playlist entries
- **AND** the user must explicitly confirm before removal occurs

#### Scenario: Remove from library cascades cleanup of track dependencies

- **WHEN** a user confirms `Remove from library` for a saved track
- **THEN** the system removes the track entity from the library
- **AND** the system removes all file links that point to that track
- **AND** the system removes the loops of that track and the adjusted tracks and loops made from it
- **AND** the system removes playlist entries that reference that track or any removed loop or adjusted entity
- **AND** active playback and queue state are updated immediately so removed items are no longer referenced, while playback continues with the next available queue item when possible

### Requirement: Availability feedback stays connection-first for Drive-backed library items

The system SHALL keep Drive-backed library availability feedback progressive: top-level connection state first, then per-item repair actions only when connection is available.

#### Scenario: Disconnected state is surfaced at the top level first

- **WHEN** the app cannot reach the Drive connectivity needed to validate or open linked saved items
- **THEN** Library surfaces show a single top-level connected/disconnected state
- **AND** individual broken-source remediation is not presented as the primary feedback while that connection state is unresolved

#### Scenario: Broken linked items surface per-item recovery only after connectivity is available

- **WHEN** Drive connectivity is available and a saved item's underlying source file has been moved or removed in Drive
- **THEN** that item surfaces an individual issue state
- **AND** the issue state offers `Reconnect` and `Remove from library`

#### Scenario: Reconnect preserves library relationships for a broken source item

- **WHEN** a user chooses `Reconnect` for a broken saved item
- **THEN** the system opens a relink flow for the underlying source file
- **AND** a successful reconnect preserves the saved entity's existing library metadata and file links instead of creating a replacement entity from scratch

#### Scenario: Remove from library deletes all references for a broken source item

- **WHEN** a user chooses `Remove from library` for a broken saved item
- **THEN** the system removes the underlying saved entity and every file link that points to it
- **AND** that action is clearly distinguished from the normal pointer-level `Delete from folder` operation

#### Scenario: Folderless workflow remains supported outside Files

- **WHEN** a user does not want to organize content into folders
- **THEN** the system continues to support complete rehearsal workflows through dedicated library views, tags, and filters

### Requirement: Loop parent-track context remains visible in standalone organization result views

The system SHALL preserve and display loop parent-track context even when loops appear in standalone search, tag, or folder result groups.

#### Scenario: Standalone loop result shows parent linkage

- **WHEN** a loop is displayed in the Files view, a folder result, a search result, or a tag-filtered list
- **THEN** the system shows that loop's parent track identity so users can recover source context quickly

#### Scenario: Search and organization results keep loops visible as a top-level result category

- **WHEN** library search, tag results, or folder results include loops
- **THEN** the system displays loops in their own visible result category
- **AND** the UI does not require a separate enablement step to surface them there

### Requirement: Drive folder contents can be imported into Library recursively

The system SHALL let a user import supported audio from selected Drive folders into a chosen Library destination either as a flat collection or as a reproduced folder hierarchy.

#### Scenario: Preserve a selected Drive folder hierarchy

- **WHEN** a user imports a selected Drive folder with `Preserve structure` into a Library destination
- **THEN** the system creates a Library folder named after the selected Drive folder under that destination
- **AND** it recreates accessible descendant folders beneath that folder
- **AND** it saves or reuses every supported descendant audio source and links each track into the corresponding reproduced folder

#### Scenario: Flatten a selected Drive folder hierarchy

- **WHEN** a user imports a selected Drive folder with `Flatten` into a Library destination
- **THEN** the system saves or reuses every supported descendant audio source
- **AND** it links those tracks directly into the chosen destination without creating folders from the Drive hierarchy

#### Scenario: Individually selected tracks use the chosen destination

- **WHEN** a bulk selection contains individual Drive audio results not owned by a selected folder import
- **THEN** the system saves or reuses those tracks and links them directly into the chosen Library destination

#### Scenario: Matching folder import includes nonmatching descendants

- **WHEN** a folder was selected from search results because the folder name matched the query
- **THEN** recursive import includes every supported accessible audio source in that folder subtree
- **AND** descendant filenames are not required to match the original search query

### Requirement: Bulk imports reuse canonical sources and normalize overlaps

The system SHALL plan bulk Drive imports by stable Drive identity so overlapping selections and existing saved content do not create duplicate saved sources.

#### Scenario: Selected folder owns selected descendants

- **WHEN** the selection includes a Drive folder and tracks or folders contained by that selected folder
- **THEN** the import plan keeps the highest selected folder as the recursive import root
- **AND** it removes separately selected descendants from duplicate processing
- **AND** the review summary reports the collapsed overlaps

#### Scenario: Already-saved Drive track is reused

- **WHEN** an imported Drive file already exists as a saved Library source with the same Drive file identity
- **THEN** the system reuses that canonical source instead of creating another saved track
- **AND** it adds a missing link in the import destination when needed
- **AND** it reports the track as reused or already present as applicable

#### Scenario: Duplicate visible names are resolved without per-item prompts

- **WHEN** reproduced Drive folders or imported links conflict case-insensitively with names already present in a Library folder
- **THEN** the system applies the Library's keep-both naming convention deterministically
- **AND** the import continues without requiring a separate prompt for every conflict
- **AND** original Drive names and paths remain available through source provenance

#### Scenario: Retrying a partial import is idempotent

- **WHEN** a user retries failed work from a partially completed import
- **THEN** the system replans against current Library state
- **AND** it reuses sources, folders, and links that already completed rather than duplicating them

### Requirement: Adjusted tracks and loops are ordinary organizable library entities

The system SHALL treat entities created from playback shaping as first-class members of the saved library for browsing, ordering, filtering, tagging, and search, while keeping their source relationship and transform visible.

Companion mockup state: design screen 1j shows an adjusted track in search results with its transform and source in the row.

#### Scenario: Adjusted entities appear in the Files, Tracks, and Loops views

- **WHEN** an adjusted track or loop exists in the saved library
- **THEN** it appears in the Files view alongside other saved entities, and in the Tracks or Loops view according to its kind

#### Scenario: Adjusted entities participate in sort, filter, and search

- **WHEN** a user applies an explicit sort field and direction, an entity-type filter, a tag filter with either match mode, or a library search query
- **THEN** adjusted entities are included on the same terms as saved tracks and loops

#### Scenario: Adjusted entities stay visually distinguishable from their source

- **WHEN** an adjusted entity appears in any list or result row
- **THEN** the row shows its speed and pitch transform and identifies the source item it was derived from

#### Scenario: Adjusted entities are ordinary files ordered only by the active sort

- **WHEN** the Files view lists a folder that contains adjusted tracks or adjusted loops
- **THEN** each one is a top-level row of its own kind, named by its own (possibly renamed) label
- **AND** rows are ordered only by the active sort field and direction, with no grouping, nesting, or indentation under the source track

#### Scenario: Adjusted entities reach their source's original Drive location

- **WHEN** a user chooses `Show in Add` or `Open in Google Drive` for an adjusted track or loop
- **THEN** the system resolves the current Drive location through the adjusted entity's source track, exactly as it would for that source track

#### Scenario: Bulk Drive import never reuses an adjusted entity as a canonical source

- **WHEN** a bulk Drive import plans reuse for a Drive file that has a saved source track and one or more adjusted entities of that track
- **THEN** the planner matches only the saved source track as the canonical source
- **AND** it does not link, count, or report an adjusted entity as reused or already present

### Requirement: Saved item menus are the same in every Library view apart from view-specific actions

The system SHALL build the overflow menu for a saved track, loop, or playlist from one shared definition per item kind, so the item's own actions, labels, order, sections, and state feedback are identical in the Files, Tracks, Loops, and Playlists views, in tag detail, in Library search results, and in the track-scoped loop view. A view SHALL add only actions that act on its own container, never remove or relabel an item action.

#### Scenario: Saved track menu

- **WHEN** a user opens the overflow menu of a saved track in any of those views
- **THEN** the menu shows the track's `From <path>` provenance line when its original Drive location is known
- **AND** it offers, in this order and where they apply: `Play next`, `Add to queue`, `Make loop`, `View track loops`, `Add to playlist`, `Reconnect`, `Show in Add`, `Open in Google Drive`, `Edit tags`, then the view's own actions, then `Remove from library` last

#### Scenario: Saved loop menu

- **WHEN** a user opens the overflow menu of a saved loop in any of those views
- **THEN** it offers, in this order and where they apply: `Play next`, `Add to queue`, `Add to playlist`, `Edit loop`, `Edit tags`, then the view's own actions, then `Remove from library` last

#### Scenario: Saved playlist menu

- **WHEN** a user opens the overflow menu of a saved playlist in any of those views
- **THEN** it offers `Add items`, `Edit tags`, then the view's own actions, then `Remove from library` last

#### Scenario: View-specific actions

- **WHEN** the menu is opened from the Files view
- **THEN** the view's own actions are the file-link actions `Create a copy`, `Rename`, `Move to folder`, and `Delete from folder`, which act on that link only, with `Delete from folder` directly before `Remove from library`
- **AND** outside Files, where a row is the item itself rather than a link, a playlist's own action is `Rename playlist`, which renames the playlist
- **AND** no other view adds, removes, or relabels actions

#### Scenario: One removal label with each kind's existing flow

- **WHEN** a user chooses `Remove from library` for a track, loop, or playlist from any view
- **THEN** the system runs that kind's existing impact-aware confirmation and removal: the track cascade, loop removal, or playlist removal
- **AND** the action reads `Remove from library` for every kind rather than `Remove`, `Remove loop`, or `Remove playlist`

### Requirement: Saved track menus offer lyrics in every Library view

The shared saved-item menu SHALL offer `Lyrics` on a track that has none and `Edit lyrics` on one that has lyrics, in every Library view and on Recents, Up Next, and the playback sheet menus that share it, with one icon from the shared menu icon map. Loops and adjusted tracks SHALL offer the same action, which opens the editor for the owning track. The action SHALL be placed with the item's other organizing actions (after `Edit tags`) and SHALL NOT appear in bulk action menus.

#### Scenario: Track without lyrics

- **WHEN** a user opens the menu of a track that has no lyrics
- **THEN** the menu offers `Lyrics`, which opens the lyrics editor

#### Scenario: Track with lyrics

- **WHEN** a user opens the menu of a track that has lyrics
- **THEN** the menu offers `Edit lyrics` in the same position

#### Scenario: Loop menu opens the owning track's lyrics

- **WHEN** a user chooses `Lyrics` on a loop
- **THEN** the editor opens for the loop's track and its subtitle names that track

#### Scenario: Not offered in bulk menus

- **WHEN** a user opens the bulk action menu over a selection
- **THEN** it does not offer a lyrics action

### Requirement: Saved track menus offer sheet music as a quiet option

The shared saved-item menu SHALL offer `Sheet music` on tracks, loops, and adjusted tracks in the same menus that offer lyrics, placed immediately after `Lyrics` / `Edit lyrics`, with one icon from the shared menu icon map. The label SHALL stay `Sheet music` whether or not sources are attached, it SHALL open the manager sheet for the owning track, and it SHALL NOT appear in bulk action menus. Removing or adjusting a track SHALL follow the same rules for sheet music links as for lyrics.

#### Scenario: Track menu

- **WHEN** a user opens the menu of any saved track
- **THEN** it offers `Sheet music` directly after `Lyrics` or `Edit lyrics`

#### Scenario: Loop menu opens the owning track's sources

- **WHEN** a user chooses `Sheet music` on a loop
- **THEN** the manager sheet opens for the loop's track and its subtitle names that track

#### Scenario: Not offered in bulk menus

- **WHEN** a user opens the bulk action menu over a selection
- **THEN** it does not offer a sheet music action

### Requirement: The saved-item menu offers Markers

The shared saved-item menu SHALL include a `Markers` action for tracks, loops, and adjusted tracks, placed after `Sheet music`, with an icon from the shared menu icon map. The action SHALL open the markers list for the owning track (filtered to the loop's range for a loop) and SHALL be unavailable when the owner no longer exists. Playlist, folder, and bulk menus SHALL NOT include it.

#### Scenario: Track menu

- **WHEN** the user opens the menu of a saved track
- **THEN** it includes `Markers` after `Sheet music`

#### Scenario: Loop menu

- **WHEN** the user opens `Markers` from a loop's menu
- **THEN** the list shows only the markers within that loop, titled for the owning track

#### Scenario: Bulk menu

- **WHEN** several items are selected
- **THEN** the bulk menu has no `Markers` action

### Requirement: Markers are internal to a track and are not library files

The system SHALL treat markers as part of a track, not as library entities: they SHALL NOT be nodes in the Files tree, SHALL NOT be searched, tagged, sorted, added to playlists, or included in bulk operations, and SHALL be removed when the owning track is removed.

#### Scenario: Files tree

- **WHEN** a track has markers
- **THEN** the Files tree shows no additional entries for them

#### Scenario: Removing a track

- **WHEN** a track with markers is removed
- **THEN** its markers are removed and no leftover entries appear in any view

### Requirement: Library destination choices use the folder browser

Moving or copying Files items (one row or a bulk selection), and choosing the destination for a Drive import or a bundle import, SHALL use the folder picker over the library tree. Today's guardrails SHALL be kept: no move into a selected folder or its descendants, name conflicts with a suggested name, and the import's mode choice.

#### Scenario: Row move uses the picker

- **WHEN** a user chooses `Move` from a Files row menu
- **THEN** the folder picker opens at the row's folder with `Move here (current folder)`
- **AND** it is not an options menu of `Back to …` and subfolder rows

#### Scenario: Bulk move blocks selected folders

- **WHEN** a user bulk-moves a selection that includes `Spring`
- **THEN** `Spring` and its subfolders cannot be chosen, and the picker says why

#### Scenario: Import review destination

- **WHEN** a user reviews a Drive import
- **THEN** the destination section shows an embedded folder browser, with the chosen folder's full path shown above the import action

### Requirement: Items added from Drive can be moved straight away

After adding Drive tracks to the library from Add, the system SHALL offer to move them to a library folder without leaving Add. It SHALL also let the user choose the destination before saving. This SHALL NOT apply to sheet music added to a track from Drive, which is not a library file.

#### Scenario: Move after a single save

- **WHEN** a user taps `Save` on a Drive file in Add
- **THEN** a toast says `Saved to Library` and offers `Move…` and `Open`
- **AND** `Move…` opens the library folder picker at the last destination used for moves
- **AND** choosing `Move here` moves the new Files entry there, and the toast confirms with `Moved to <folder>` and `Open`

#### Scenario: Save to a chosen folder

- **WHEN** a user long-presses `Save`, or chooses `Save to…` from the row menu
- **THEN** the library folder picker opens with `Save here`
- **AND** the file is saved directly into the chosen folder

#### Scenario: Move after a bulk import

- **WHEN** a Drive import finishes and created items at the destination's top level
- **THEN** the completion offers `Move N items…`
- **AND** moving them keeps folders with their contents and reports conflicts as a Files bulk move does
- **AND** after `Retry failed` or `Resume import`, the offer covers what every run of the import created there, until the review is dismissed
- **AND** the completion confirms the move as Files does, with `Undo` and `Open <folder>`

#### Scenario: Sheet music is not offered a move

- **WHEN** a user adds sheet music to a track from Google Drive
- **THEN** no `Saved to Library` toast, `Move…` or `Save to…` is offered, because sheet music belongs to the track and is not a Files item

#### Scenario: Two-tap repeat

- **WHEN** a user saved and moved a file to `Spring` and then saves another file
- **THEN** `Move…` opens at `Spring`, so `Move here` completes the move

### Requirement: A track can be renamed from the Tracks view

The Tracks view SHALL offer `Rename` in a track's overflow menu. Renaming SHALL change the track's name everywhere it is shown, and Files copies that still carry the track's name SHALL follow it while copies with their own name keep it.

#### Scenario: Rename from Tracks

- **WHEN** a user renames a track from the Tracks overflow menu
- **THEN** the track shows the new name in Tracks and in Files

#### Scenario: A named copy keeps its name

- **WHEN** a track is renamed from Tracks and one copy was given its own name
- **THEN** that copy keeps its own name

### Requirement: Renaming a copy in Files can rename the track

Renaming the only Files copy of a track SHALL also rename the track. When the track has several copies, the system SHALL ask `Rename all copies and the track` or `Rename this copy only` and SHALL let the user remember the answer on this device, after which the prompt is skipped.

#### Scenario: Only copy

- **WHEN** a user renames a track's only copy in Files
- **THEN** the track is renamed too

#### Scenario: Several copies, rename all

- **WHEN** a user chooses to rename all copies
- **THEN** the track and every copy take the new name

#### Scenario: Several copies, rename this one

- **WHEN** a user chooses to rename this copy only
- **THEN** only this copy changes; the track and other copies keep their names

#### Scenario: Remembered choice

- **WHEN** a user turned on `Remember my choice` earlier
- **THEN** the next rename of a multi-copy track applies that choice without asking

#### Scenario: Name clash

- **WHEN** a rename would clash with another item in a copy's folder
- **THEN** nothing is renamed and the user is offered a suggested name

### Requirement: The remembered rename choice can be changed in Settings

Settings SHALL have a `Renaming` page showing the remembered answer to the copies prompt as `Ask each time`, `All copies` or `This copy only`. Choosing `Ask each time` SHALL clear the remembered answer so the prompt returns, and a change SHALL apply to the Files rename flow at once.

#### Scenario: Clear the choice

- **WHEN** a user picks `Ask each time` on the `Renaming` page
- **THEN** the next rename of a track with several copies shows the prompt

#### Scenario: Change the choice

- **WHEN** a user picks `This copy only` on the `Renaming` page
- **THEN** the next rename of a track with several copies renames only that copy without asking
