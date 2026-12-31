## MODIFIED Requirements

### Requirement: The folder picker can create a folder

When the source can create folders, the folder picker SHALL offer `New folder`, in a sheet and in a picker that is part of a screen. It SHALL create the folder inside the shown folder and open it, ready for `<Verb> here`. Name conflicts SHALL be reported inline with a suggested name, and the typed name SHALL be kept when a folder cannot be made.

#### Scenario: Make a folder and move into it

- **WHEN** a user taps `New folder`, enters `Concert`, and confirms
- **THEN** the picker shows the new empty `Concert` folder
- **AND** `Move here` moves the item into it

#### Scenario: Make a folder in a picker that is part of a screen

- **WHEN** a user makes a folder in the picker of the import review
- **THEN** the picker opens it, and the screen's `Import here` waits until it is made and then goes into it

#### Scenario: Choosing is called off after making a folder

- **WHEN** a user makes a folder in a picker and then cancels
- **THEN** the folder stays in the library
