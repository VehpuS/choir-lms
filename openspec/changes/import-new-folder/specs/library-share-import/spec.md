## ADDED Requirements

### Requirement: The import's destination step can make a folder and names the import's own

The step that chooses where a shared library, a library file or a backup is added SHALL offer `New folder`, as every folder picker does. It SHALL say which folder the import makes for itself in the folder shown, by the name the import will use, and that existing folders and tracks are not changed.

#### Scenario: Add into a folder made on the way

- **WHEN** a user makes `From Dana` in the destination step and chooses `Add here`
- **THEN** the import's own folder is created inside `From Dana`

#### Scenario: The import is cancelled

- **WHEN** a user makes a folder in the destination step and then cancels the import
- **THEN** nothing is imported, and the folder stays in the library

#### Scenario: The import's name is taken

- **WHEN** the folder shown already holds a folder with the name the import would use
- **THEN** the note shows the name the import will use instead
