## ADDED Requirements

### Requirement: Every slider and handle works from a keyboard and speaks its value

Every control that is dragged to set a value SHALL have a name, a slider role with its value, and arrow keys that change it, including the seek bar, loop ends, the intro start, punch in and out, the piano's size and the microphone's minimum volume.

#### Scenario: Seeking with the keyboard

- **WHEN** the seek bar has focus and the user presses the right arrow key
- **THEN** the song moves forward by five seconds, and the new position is read out as a time

#### Scenario: Moving a loop's end

- **WHEN** a loop end has focus in the loop editor and the user presses an arrow key
- **THEN** the loop end moves by one step and its time is read out

### Requirement: The full player is a dialog

While the full player is open, keyboard focus and screen readers SHALL stay inside it. Opening it SHALL move the focus into it, and closing it SHALL return the focus to the control that opened it.

#### Scenario: Opening from the mini-player

- **WHEN** a keyboard user opens the full player from the mini-player and presses Tab past its last control
- **THEN** the focus returns to the first control of the player and never reaches the Library behind it

#### Scenario: Closing

- **WHEN** the user presses Escape
- **THEN** the player closes and the mini-player has the focus

### Requirement: Dragging a row never scrolls the page or loses the order

A touch that starts on a drag handle SHALL move the row and not the page, and the order shown after a drag SHALL be the order that is stored, also when the drag was interrupted.

#### Scenario: A call comes in during a drag

- **WHEN** the browser ends the touch in the middle of a drag in a playlist
- **THEN** the order on the screen is saved and is the same after a reload

#### Scenario: A long list on a phone

- **WHEN** a user drags a row by its handle in a list longer than the screen
- **THEN** the row follows the finger, and the page moves only when the row is near an edge
