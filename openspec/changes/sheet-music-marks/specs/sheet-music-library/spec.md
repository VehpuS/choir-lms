## ADDED Requirements

### Requirement: Library sheet music can be added to tracks

The system SHALL offer `Add to tracks` for sheet music in the library, and `Add to other tracks` for sheet music that is only on tracks, and SHALL let the user choose one or more tracks and composites. Each SHALL get its own link to the same file, starting with the score's name, parts and page layout.

#### Scenario: Several tracks

- **WHEN** a user adds a library score to the soprano and bass tracks of a piece
- **THEN** it opens from both, and the library's score is unchanged

#### Scenario: Already there or full

- **WHEN** a track already has the file, or holds 10 sources
- **THEN** it can't be chosen, and the list says why
