## ADDED Requirements

### Requirement: Sheet music can be marked

The system SHALL let a user draw, highlight, add text, add comments and erase on any PDF, MusicXML or MIDI file open in the viewer, whether it was opened from the library, a track or a composite, in a preset color or any color the user picks, at a width or text size set with a slider, and with undo and redo. It SHALL remember each tool's color and size on the device. It SHALL NOT change the score file.

#### Scenario: Draw and highlight

- **WHEN** a user chooses `Annotate`, draws with the pen and the highlighter, and closes the viewer
- **THEN** both marks are there when the file is opened again, also after a restart

#### Scenario: Own color and width

- **WHEN** a user picks a color with the color picker, moves the width slider and draws with the highlighter
- **THEN** the mark has that color, see-through, and that width, and the pen keeps its own

#### Scenario: Text

- **WHEN** a user taps with the text tool and types `breathe`
- **THEN** `breathe` shows on the score at that place

#### Scenario: Comment

- **WHEN** a user adds a comment and later taps its pin while reading
- **THEN** the comment's text shows, with `Edit`

#### Scenario: Erase and undo

- **WHEN** a user rubs the eraser over a mark and then chooses `Undo`
- **THEN** the whole mark is removed, and comes back

#### Scenario: Scrolling while annotating

- **WHEN** a tool is chosen and the user drags with two fingers, or chooses `Select` and drags with one outside the selected mark
- **THEN** the score scrolls and nothing is drawn

### Requirement: A mark can be changed after it is made

The system SHALL let a user select a mark and move it, resize it where it has a size, change its color and width or text size, edit its text, duplicate it and delete it, each as one undo step. It SHALL NOT move a mark that was not selected first.

#### Scenario: Move and resize

- **WHEN** a user selects a drawing, drags it, and then drags its corner
- **THEN** it is at the new place at the new size, and two `Undo` steps bring it back

#### Scenario: Recolor

- **WHEN** a user selects a highlight and picks another color
- **THEN** that highlight changes color, and the highlighter keeps its own

#### Scenario: Moved to another staff

- **WHEN** a user moves a mark from the alto staff to the tenor staff and hides the alto
- **THEN** the mark still shows, and it hides with the tenor

#### Scenario: Scrolling over a mark

- **WHEN** `Select` is chosen and a user drags from a mark that is not selected
- **THEN** the score scrolls and the mark stays where it was

### Requirement: A mark stays with the music or the page

The system SHALL keep a mark on a MusicXML or MIDI score at its bar and staff, and a mark on a PDF at its place on the page, through zoom, layout changes, rotation and part choices. It SHALL hide a mark whose part is hidden and show it again with the part.

#### Scenario: Other parts hidden

- **WHEN** a mark is on the alto staff and the user hides the soprano
- **THEN** the mark moves with the alto staff

#### Scenario: Its part hidden

- **WHEN** the user hides the alto
- **THEN** the mark is not shown, and it returns when the alto does

#### Scenario: PDF layout

- **WHEN** a user marks page 2 in `Scroll` and changes to `Pages`
- **THEN** the mark is at the same place on page 2

### Requirement: Marks belong to the file

The system SHALL show the same marks wherever the same Drive file or web link is opened, and SHALL keep them when a link to the file is removed.

#### Scenario: From a track and from the library

- **WHEN** a user marks a score on a track and opens the library's copy of it
- **THEN** the marks are there

#### Scenario: Removed and added again

- **WHEN** a user removes a marked score from its track and adds the same file again
- **THEN** its marks are there

### Requirement: Marks can be hidden and removed

The system SHALL let a user hide marks while reading, SHALL say that they are hidden with a way to show them, and SHALL let a user remove all marks on a file, which `Undo` restores while annotating.

#### Scenario: Hidden

- **WHEN** a user hides marks and opens a marked score
- **THEN** it shows without marks, with `Your marks are hidden` and `Show`

### Requirement: Backups include marks and shares ask

The system SHALL include marks in library backups, and SHALL leave them out of a folder share unless the user chooses `Include my marks on sheet music`. An import SHALL add marks to those on the file without doubling a mark it already has.

#### Scenario: Backup and restore

- **WHEN** a library with a marked score is backed up and restored on another device
- **THEN** the marks are on the score

#### Scenario: Share without choosing

- **WHEN** a user shares a folder with a marked score and leaves the choice off
- **THEN** the shared file holds no marks
