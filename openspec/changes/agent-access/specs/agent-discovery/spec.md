## ADDED Requirements

### Requirement: The page describes the app without JavaScript

The system SHALL serve, inside the app's mount point, a visible description of the app that names what it does, what it needs, how to start and what happens to the user's data, with links to the markdown pages and the source code. The running app SHALL replace it.

#### Scenario: A fetcher that runs no scripts

- **WHEN** the page is fetched and its scripts are not run
- **THEN** the HTML has one top-level heading with the app's name, and text saying it plays choir practice tracks from Google Drive and YouTube with loops and playlists

#### Scenario: Waiting for the app to load

- **WHEN** the app takes longer than a moment to start
- **THEN** the screen shows the app's icon, its name, one line about it and that it is loading, and the rest of the description is below on scrolling

#### Scenario: A phone held sideways with JavaScript off

- **WHEN** the page is shown at 844 × 390 with JavaScript off
- **THEN** all of the description can be reached by scrolling down, with no sideways scroll

#### Scenario: The app starts

- **WHEN** the app has rendered
- **THEN** the description is no longer in the page, and no content policy violation was reported

### Requirement: What the app needs is stated honestly

While Google sign-in is limited to invited accounts, every agent-facing file that describes the app SHALL say that connecting Google Drive is invite-only for now. The pages SHALL also say that Drive audio needs the user's own Google sign-in, and what works without it. No page SHALL say that the app needs no account.

#### Scenario: An agent asks what is needed

- **WHEN** an agent reads `agents.md`
- **THEN** it learns that the user must sign in to Google themselves for Drive audio, and that YouTube tracks, loops and playlists work without it

#### Scenario: An agent that reads only the catalog

- **GIVEN** sign-in is limited to invited accounts
- **WHEN** an agent reads only the app's entry in the host's catalog
- **THEN** it learns that connecting Google Drive is invite-only for now

#### Scenario: The app opens to everyone

- **WHEN** the one setting that says who can sign in is changed to open, and the files are regenerated
- **THEN** no file says invite-only

### Requirement: AI training crawlers are asked to stay out

The site's robots rules SHALL disallow its path for the crawlers named in the design as collecting text for AI training, SHALL leave it open to search engines, AI search and agents fetching a page for a user, and SHALL NOT change the rules of any other site on the host.

#### Scenario: A training crawler

- **WHEN** the host's robots.txt is read for `GPTBot`
- **THEN** `/choir-lms/` is disallowed and the other sites' paths are allowed

#### Scenario: An assistant answering a user

- **WHEN** the host's robots.txt is read for `Claude-User` or `OAI-SearchBot`
- **THEN** every agent-facing file of the site is allowed

### Requirement: Markdown pages, an index and a sitemap

The system SHALL serve `llms.txt`, `about.md`, `use.md`, `agents.md`, `privacy.md` and `sitemap.xml` under the site's path, and `llms.txt` SHALL link every markdown page.

#### Scenario: Following the index

- **WHEN** an agent fetches `llms.txt` and each link in it on this site
- **THEN** each answers with status 200 and a text content type

### Requirement: The privacy page names every place data goes

`privacy.md` SHALL say what stays on the device, and SHALL name each outside service the app contacts, what is sent and what starts it. The system SHALL also serve the same words as `privacy.html`, a formatted page that runs no script, and SHALL link people to that one.

#### Scenario: Looking up lyrics

- **WHEN** a person reads `privacy.md`
- **THEN** it says that `Look up` sends the title, artist and track length to LRCLIB, and only when the user asks for it

#### Scenario: A person opens the privacy link

- **WHEN** a person follows the `Privacy` link on the app's page
- **THEN** the browser shows a formatted page in the app's colours, not plain text or a download

#### Scenario: Finding it inside the app

- **WHEN** a person opens the account menu, on any screen size
- **THEN** `Privacy` is the last row, reachable by scrolling the menu if needed, and opens the privacy page

### Requirement: One source, no stale copies

The agent-facing files SHALL be generated from one source and committed, and the tests SHALL fail when a committed file differs from what the source generates.

#### Scenario: The source changes alone

- **WHEN** a fact changes in the source and the files are not regenerated
- **THEN** a test fails and names the stale file

### Requirement: The host's root files list the site

The site SHALL publish a robots block limited to its own path and a catalog entry pointing to its own catalog, so that an agent starting at the host's root can reach every agent-facing file of the site.

#### Scenario: From the host's root

- **WHEN** the discovery check starts at `https://vehpus.github.io` for this site
- **THEN** it reaches the site's catalog, pages and sitemap, and its skill once there is one, without a broken step

#### Scenario: A break is reported

- **WHEN** a file on that trail is missing on the live site
- **THEN** the daily check fails and names the file and the step
