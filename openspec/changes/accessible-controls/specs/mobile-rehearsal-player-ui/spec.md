## ADDED Requirements

### Requirement: Controls and text can be seen

The outline or fill that shows where a control is SHALL have a contrast of at least 3:1 with what is around it, and all text that carries information SHALL have at least 4.5:1, also on rows that are dimmed. The theme's color pairs SHALL be checked by a test.

#### Scenario: Buttons and fields

- **WHEN** a button, chip or field that is not filled is shown on the background or on a card
- **THEN** its outline has a contrast of at least 3:1

#### Scenario: A row that needs Google Drive

- **WHEN** a saved song's row is dimmed because the Drive session has ended
- **THEN** its name and details are still readable at 4.5:1

### Requirement: Text follows the size the user chose

No text SHALL be smaller than 11 px at the default size, and text SHALL grow with the browser's text size up to 200% without being cut off or covering other controls.

#### Scenario: Larger text

- **WHEN** the browser's text size is set to 200%
- **THEN** the tab labels, list rows, player and sheets grow with it, and every control can still be reached
