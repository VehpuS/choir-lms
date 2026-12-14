## ADDED Requirements

### Requirement: PDF scores open in every supported browser and run nothing from the file

The web viewer SHALL open PDF sheet music in the browsers the app supports, including Safari releases before 18.2, SHALL draw images stored in a PDF's scanned (JBIG2) and JPEG 2000 formats, and SHALL NOT compile or run code taken from the PDF (such as its fonts) with `eval`. The PDF engine and its image decoders SHALL load only when a PDF is opened and SHALL be fetched from the app's own origin.

#### Scenario: A PDF with a JPEG 2000 image

- **WHEN** a user opens a PDF whose page holds a JPEG 2000 image
- **THEN** the page is drawn with the image, and the decoder it needs is fetched from the app's own origin

#### Scenario: A browser without the newest JavaScript features

- **WHEN** a user opens a PDF in Safari 17 on an iPhone
- **THEN** the PDF opens and its pages draw as in a current browser

#### Scenario: Nothing from the file is run as code

- **WHEN** any PDF is opened under the app's Content-Security-Policy, which does not allow `eval`
- **THEN** it opens with no policy violation
