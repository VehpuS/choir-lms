## ADDED Requirements

### Requirement: Removing a song removes its stored copy

`Remove from library` SHALL also delete the song's stored audio when no other saved item uses the same Drive file, and the confirmation SHALL say so.

#### Scenario: The last item that uses the file

- **WHEN** a user removes a song that is kept offline and nothing else uses its file
- **THEN** the confirmation says that its offline copy is deleted too, with the size, and that the file in Google Drive stays
- **AND** after the removal the offline files view no longer lists it

#### Scenario: Another item still uses the file

- **WHEN** a composite still uses the removed song's Drive file
- **THEN** the stored copy is kept
