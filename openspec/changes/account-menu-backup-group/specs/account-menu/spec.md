## ADDED Requirements

### Requirement: Backup and import actions share one button in the account menu

The account menu SHALL offer `Back up library`, `Restore from backup` and `Import shared library` behind one `Back up and import` button, with or without a Google Drive session, and SHALL NOT list them at its top level.

#### Scenario: Opening the group

- **WHEN** the user presses `Back up and import` in the account menu
- **THEN** the same card shows a back button, the title `Back up and import` and the three actions, in place of the menu's other buttons
- **AND** focus moves to the back button

#### Scenario: Going back

- **WHEN** the group is open and the user presses its back button, Escape, or the browser's or phone's Back
- **THEN** the card shows the menu's top level again, with focus on `Back up and import`
- **AND** a further Escape or Back closes the menu

#### Scenario: Choosing an action

- **WHEN** the user presses one of the three actions
- **THEN** the menu closes and that action's flow opens, as it did from the top level

#### Scenario: Opening the menu again

- **WHEN** the menu was closed while the group was open, and the user opens it again
- **THEN** it shows its top level
