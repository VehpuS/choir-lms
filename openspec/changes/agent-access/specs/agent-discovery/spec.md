## ADDED Requirements

### Requirement: The page describes the app without JavaScript

The system SHALL serve, inside the app's mount point, a visible description of the app that names what it does, what it needs, how to start and what happens to the user's data, with links to the markdown pages and the source code. The running app SHALL replace it.

#### Scenario: A fetcher that runs no scripts

- **WHEN** the page is fetched and its scripts are not run
- **THEN** the HTML has one top-level heading with the app's name, and text saying it plays choir practice tracks from Google Drive and YouTube with loops and playlists

#### Scenario: A phone held sideways with JavaScript off

- **WHEN** the page is shown at 844 × 390 with JavaScript off
- **THEN** all of the description can be reached by scrolling down, with no sideways scroll

#### Scenario: The app starts

- **WHEN** the app has rendered
- **THEN** the description is no longer in the page, and no content policy violation was reported

### Requirement: What the app needs is stated honestly

Every agent-facing page SHALL say that audio from Google Drive needs the user's own Google sign-in, who can sign in at present, and what works without it. No page SHALL say that the app needs no account.

#### Scenario: An agent asks what is needed

- **WHEN** an agent reads `agents.md`
- **THEN** it learns that the user must sign in to Google themselves for Drive audio, and that YouTube tracks, loops and playlists work without it

### Requirement: Markdown pages, an index and a sitemap

The system SHALL serve `llms.txt`, `about.md`, `use.md`, `agents.md`, `privacy.md` and `sitemap.xml` under the site's path, and `llms.txt` SHALL link every markdown page.

#### Scenario: Following the index

- **WHEN** an agent fetches `llms.txt` and each link in it on this site
- **THEN** each answers with status 200 and a text content type

### Requirement: The privacy page names every place data goes

`privacy.md` SHALL say what stays on the device, and SHALL name each outside service the app contacts, what is sent and what starts it.

#### Scenario: Looking up lyrics

- **WHEN** a person reads `privacy.md`
- **THEN** it says that `Look up` sends the title, artist and track length to LRCLIB, and only when the user asks for it

### Requirement: One source, no stale copies

The agent-facing files SHALL be generated from one source and committed, and the tests SHALL fail when a committed file differs from what the source generates.

#### Scenario: The source changes alone

- **WHEN** a fact changes in the source and the files are not regenerated
- **THEN** a test fails and names the stale file

### Requirement: The host's root files list the site

The site SHALL publish a robots block limited to its own path and a catalog entry pointing to its own catalog, so that an agent starting at the host's root can reach every agent-facing file of the site.

#### Scenario: From the host's root

- **WHEN** the discovery check starts at `https://vehpus.github.io` for this site
- **THEN** it reaches the site's catalog, pages, sitemap and skill without a broken step

#### Scenario: A break is reported

- **WHEN** a file on that trail is missing on the live site
- **THEN** the daily check fails and names the file and the step
