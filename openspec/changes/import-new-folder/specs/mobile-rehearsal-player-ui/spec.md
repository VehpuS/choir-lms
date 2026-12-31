## MODIFIED Requirements

### Requirement: Surfaces without a companion mockup adopt the Nocturne primitives without behavior change

The system SHALL render every surface that has no companion mockup state in screens 1a–1j by composing the same Nocturne primitives the mocked surfaces use, and SHALL NOT change that surface's behavior, copy, or placement as part of the restyle.

Companion mockup states: none of these surfaces has its own state. Closest references: design screen 1e (Drive rows, save acknowledgment), 1h (pinned two-action footer), and 1j (kickers, segmented controls, chips).

#### Scenario: Primary actions everywhere are accent outlines

- **WHEN** a surface presents a primary action such as `Continue`, `Import here`, `Cancel import`, `Dismiss`, `Retry failed`, `Play all`, `Save loop`, or `Update playlist`
- **THEN** the system renders it as an accent-outlined action and renders its secondary actions as neutral outlines, rather than filling the control with an accent or legacy brand color

#### Scenario: Drive search selection mode is restyled without reducing it

- **WHEN** a user enters selection mode from Drive search results in Add
- **THEN** each selectable folder and audio row shows its selected or unselected state with a dedicated glyph plus the row's active title treatment rather than color alone, and the selection count, `Select all` (which becomes `Deselect all` once every loaded result is selected), `Cancel`, `Continue`, and `Edit Selection` controls remain present with their existing behavior
- **AND** folder results and audio results keep their containing Drive path on the row's muted meta line, with matched query text highlighted as in design screen 1j

#### Scenario: Browsing from a folder search result keeps its return action

- **WHEN** a user opens a folder from Drive search results
- **THEN** the explorer header shows the `Search results` return action as a distinct control from parent-folder back navigation, styled as a secondary header action on the Nocturne tokens

#### Scenario: Drive import review, progress, and completion use the shared primitives

- **WHEN** a user reviews, runs, or finishes a bulk Drive import
- **THEN** the destination picker, `Preserve structure` / `Flatten` choice, summary counts, phased progress with completed and total work, and completion summary with per-outcome counts and failed-item reasons render with kickers, rows, segmented or chip controls, a pinned action footer, and monospaced numeric counts from the Nocturne token set
- **AND** progress is shown as an accent line or ring rather than a filled accent block

#### Scenario: Original-location actions and feedback use the shared primitives

- **WHEN** a user opens the options menu for a saved track and chooses `Show in Add` or `Open in Google Drive`
- **THEN** the menu shows the track's `From <path>` provenance as a muted meta line, shows the `Checking Drive…` pending state and any unresolved-location issue through the shared status-card primitive, and keeps both actions in their existing menu section and order

#### Scenario: Every Drive row in Add offers its actions from an overflow menu

- **WHEN** a user views a folder's audio rows in Add, in browse or search results
- **THEN** each audio row keeps its preview play control and its `Save` action, which becomes a `Saved` toggle once saved (pressing it starts removal behind the existing confirmation) at the same fixed width in every state, and also shows an overflow control on every row, not only saved ones
- **AND** the overflow menu is titled with the file's full, untruncated name and offers preview playback, `Save to Library` or `Remove from library`, and `Open in Google Drive`, which opens that file's own Google Drive page
- **AND** a row whose file is not a supported audio format shows that reason on its meta line, offers no playback or save control, and still offers `Open in Google Drive`

#### Scenario: Playlist detail play actions match the Tracks view pattern

- **WHEN** a user views playlist detail
- **THEN** its icon-first ordered-play and shuffle-play actions render as the same paired accent-outline and neutral-outline actions used for `Play all` / `Shuffle` in design screen 1c, inside playlist detail rather than in the shared app bar
