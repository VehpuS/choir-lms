## ADDED Requirements

### Requirement: Sheet music can be added to a track from the library

The system SHALL offer `From your library` in the add flow of a track or composite when the library holds sheet music, listing the saved scores. A score whose file the track already has SHALL be refused with its name there.

#### Scenario: Add from the library

- **WHEN** a user chooses `From your library` on a track and picks a score
- **THEN** the track has its own link to that file, and the library's score stays
