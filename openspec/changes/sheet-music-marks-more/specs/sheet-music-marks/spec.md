## ADDED Requirements

### Requirement: Lines and symbols can be marked

The system SHALL let a user mark a straight line, a crescendo hairpin, a diminuendo hairpin, a breath mark and an accent on any sheet music that can be marked, in any color and at a size set with a slider. It SHALL let them be selected and changed like other marks, and a line or hairpin be reshaped from either end.

#### Scenario: Hairpin

- **WHEN** a user chooses the crescendo hairpin and drags across two bars, in either direction
- **THEN** a level hairpin that opens to the right covers those bars, and it is there when the file is opened again

#### Scenario: Breath mark

- **WHEN** a user chooses the breath mark and taps above the soprano staff
- **THEN** it shows there, and hides when the soprano is hidden

#### Scenario: Pull one end

- **WHEN** a user selects a line and drags one of its ends
- **THEN** the other end stays where it was

### Requirement: Several marks can be changed together

The system SHALL let a user select several marks, by tapping them or by dragging a box around them, and move, recolor, duplicate or delete them together, each as one undo step. Scrolling SHALL stay possible while several marks are being selected.

#### Scenario: Box around a passage

- **WHEN** `Select several` is on and a user drags a box over two bars
- **THEN** every shown mark the box touches is selected, and the number is shown

#### Scenario: Move a passage

- **WHEN** a user drags one of four selected marks
- **THEN** all four move by the same distance, and one `Undo` brings them all back

#### Scenario: Recolor

- **WHEN** a user picks a color while a drawing, a text and a highlight are selected
- **THEN** all three take it, and the highlight stays see-through

#### Scenario: Scroll

- **WHEN** `Select several` is on and the user drags with two fingers
- **THEN** the score scrolls and the selection stays

### Requirement: Comments are listed

The system SHALL list all comments of the open sheet music with their text and place, in the order of the music or the pages, and SHALL go to a comment when it is chosen, with its pin showing.

#### Scenario: Jump on a score

- **WHEN** a user opens `Go to` and taps a comment at bar 42
- **THEN** the score goes to bar 42 and the pin is pointed out

#### Scenario: Its part is hidden

- **WHEN** the chosen comment is on the tenor staff and the tenor is hidden
- **THEN** the tenor is shown again and the pin is pointed out

#### Scenario: Jump on a PDF

- **WHEN** a user opens `Go to page` and taps a comment on page 3
- **THEN** page 3 shows with the pin pointed out

### Requirement: A copy with marks can be saved

The system SHALL save a copy of the open sheet music with its marks drawn on it, as a PDF of all pages or a picture of the current page, without sending the score or the marks anywhere and without changing them. It SHALL let the user have the comments numbered on the score and written out.

#### Scenario: A marked PDF

- **WHEN** a user saves a copy of a three-page PDF with comments written out
- **THEN** the saved PDF has the three pages with their marks and numbered comments, and a page that lists them

#### Scenario: A marked score

- **WHEN** a user shows only the alto and the tenor of a MusicXML score and saves a copy
- **THEN** the saved PDF has those two parts on A4 pages, with their marks at the right bars

#### Scenario: Without comments

- **WHEN** a user turns off `Write out comments`
- **THEN** the copy has no comment pins and no list

#### Scenario: It can't be made

- **WHEN** a page can't be drawn
- **THEN** the user is told, and no file is saved
