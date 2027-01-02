## MODIFIED Requirements

### Requirement: Save actions show consistent, non-stale acknowledgment

The system SHALL acknowledge every save that adds an item to the personal library with the same floating message, above the dock, and SHALL avoid resurfacing an old acknowledgment as though it were the result of an action the user just took. A message about a save or about a problem SHALL NOT move the rows of a list, and SHALL be visible from wherever the action was taken.

#### Scenario: Saving a track from Add matches the other save acknowledgments

- **WHEN** a user saves a Drive source into the library from an Add browse or search result row
- **THEN** the system shows a floating message naming the saved item, with an explicit dismiss action
- **AND** the row's control state (for example swapping `Save` for a management affordance) is not the only feedback shown
- **AND** the rows of the list stay where they were, when the message appears and when it goes

#### Scenario: Saving several tracks in a row

- **WHEN** a user saves three Drive sources one after the other
- **THEN** one message is updated to say how many were saved, and the next row's `Save` stays under the finger

#### Scenario: A problem far down a list

- **WHEN** an action on a row far down a list fails
- **THEN** the message is visible without scrolling, names the real reason, and stays until the user closes it or the cause is gone

#### Scenario: A dismissed or stale acknowledgment does not reappear as new

- **WHEN** a user navigates away from a screen that showed an undismissed save acknowledgment and later returns to that screen without taking a new matching save action
- **THEN** the system does not present that earlier acknowledgment as though it just resulted from a fresh action
- **AND** an acknowledgment already explicitly dismissed by the user stays dismissed when the user returns to that screen
