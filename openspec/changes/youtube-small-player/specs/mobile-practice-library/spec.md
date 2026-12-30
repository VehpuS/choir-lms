## ADDED Requirements

### Requirement: A YouTube video keeps playing in a small player when the playback screen is minimized

While a YouTube track plays, the system SHALL keep its video visible in a small player when the user minimizes the playback screen, at no less than 200 by 200 px, with nothing drawn over it, and SHALL keep it playing without reloading it. The small player SHALL offer opening the playback screen, moving it and closing it, beside the video.

#### Scenario: Minimizing a playing video

- **WHEN** a YouTube video plays and the user minimizes the playback screen
- **THEN** the video keeps playing in the small player above the mini-player

#### Scenario: Minimizing a paused video

- **WHEN** a YouTube video is paused and the user minimizes the playback screen
- **THEN** no small player shows, and play in the mini-player starts the video in the small player

#### Scenario: Closing the small player

- **WHEN** the user closes the small player
- **THEN** the video pauses and is put away, and the mini-player stays

#### Scenario: A phone on its side

- **WHEN** the window is wide and short and the user minimizes the playback screen
- **THEN** the video shows at the top of the Now Playing pane and covers nothing

#### Scenario: The next item of a queue

- **WHEN** the queue moves on while the playback screen is closed
- **THEN** a YouTube video plays in the small player, and for any other track the small player goes away

#### Scenario: Leaving the app

- **WHEN** the app goes to the background or the phone locks
- **THEN** the video pauses

### Requirement: Nothing the app opens covers a playing YouTube video

While a YouTube video plays, the system SHALL place it clear of the sheets, menus, dialogs and viewers the user opens, or pause it until there is room.

#### Scenario: Opening a menu or sheet

- **WHEN** the user opens a sheet, Up next or Speed & pitch in the upright layout while a YouTube video plays
- **THEN** the video moves to the top of the window and keeps playing, and the sheet ends below it

#### Scenario: Reading sheet music

- **WHEN** the user opens a full-screen viewer while a YouTube video plays
- **THEN** the video stays in a corner over the viewer and can be moved

#### Scenario: No room

- **WHEN** what is open leaves no room for the video
- **THEN** the video pauses, and carries on when there is room again
