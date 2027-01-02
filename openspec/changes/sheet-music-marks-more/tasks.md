# Tasks: lines, several marks, comments and a marked copy

Each section is a batch: validated and committed on its own. Nothing starts before 0.1.

## 0. Agree

- [x] 0.1 Moshe approves the mock and the plan (2027-01-02: "Build it")

## 1. Lines and symbols

- [x] 1.1 Models: `line` and `symbol`, limits, parser, move, scale and end points; the library file format; with specs
- [x] 1.2 Drawing, frames and handles for both kinds, from both position maps; with specs
- [x] 1.3 The tool, its choices and sizes, remembered on the device; upright, on its side and desktop; with specs
- [ ] 1.4 Browser scenario: a hairpin and a breath mark on a score, reopened; a line on a PDF; pull one end, undo

## 2. Several marks

- [ ] 2.1 Edits on several marks as one undo step; with specs
- [ ] 2.2 The switch, taps, the box, Shift-click and keys; two fingers still scroll; with specs
- [ ] 2.3 Color, duplicate and delete for a group
- [ ] 2.4 Browser scenario: box a passage, move it to another bar, recolor it, one `Undo` each

## 3. List of comments

- [ ] 3.1 Rows in order with their place, for scores and PDFs; with specs
- [ ] 3.2 In the `Go to` drawer, the `Go to page` sheet and the marks menu; the jump, a hidden part, hidden marks, the circle
- [ ] 3.3 Browser scenario: jump to a comment on a hidden part, and to one on page 3 of a PDF

## 4. A marked copy of a PDF

- [ ] 4.1 The PDF writer for page pictures; with specs that read its output back
- [ ] 4.2 Draw a page with its marks and numbered comments, and the page that lists them
- [ ] 4.3 The sheet: format, comments, preview, progress, `Cancel`, failure; saved or shared
- [ ] 4.4 Browser scenario: save a marked PDF, open the result, count its pages

## 5. A marked copy of a score

- [ ] 5.1 Try the paper layout on a short and a long score: time, memory, fonts. Write what was found in `design.md`
- [ ] 5.2 Its position map, with a mark cut at a row's end; with specs
- [ ] 5.3 The copy from MusicXML and MIDI, with the parts that show; browser scenario

## 6. Finish

- [ ] 6.1 README, `docs/design-context.md`, the agent-facing pages from `content.ts`; the privacy page checked, any change pointed out to Moshe
- [ ] 6.2 Lint, tests, typechecks, browser tests
- [ ] 6.3 Moshe tries it on his phone after the deploy: pulling a hairpin, the box, a saved copy printed or sent

## Follow-ups
