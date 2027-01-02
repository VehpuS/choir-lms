---
name: apple-hig
description: "Apply Apple's Human Interface Guidelines to iPhone and iPad UI, in a native app (Swift, React Native, Expo) or a web app opened in Safari or from the home screen. Use when designing or reviewing tab bars, navigation, lists, context menus, search, progress and loading, sheets and modals, buttons, safe areas, Dynamic Type, dark mode or VoiceOver, or when asked whether something follows Apple's guidelines or feels native on iOS."
metadata:
  version: "1.1.0"
  source: https://github.com/VehpuS/skills
---

# Apple HIG for iPhone and iPad

Summarized from the [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines). Adapted from the `apple-hig-ios` skills of choir-lms (native) and singing-synthesis (web); the app's screens and component names come from the project's design context (see `design-context`). For players, transports and music icons, also use `music-app-ui`.

When proposing a layout change, draw it with `ui-mocks` first, at the frames the design context lists.

## Native or web

Read the design context's **Platforms and frames** to know which applies. The guidance below is written in HIG terms; on the web, use these counterparts:

| HIG concept | Native (UIKit, SwiftUI, React Native) | Web on iPhone and iPad |
|---|---|---|
| Hit region 44 × 44 pt | `minimumHitTarget`, padding, `hitSlop` | 44 × 44 CSS px (`min-width`, `min-height`, padding) |
| Safe areas | safe area insets, `SafeAreaView` | `viewport-fit=cover` and `env(safe-area-inset-*)` |
| SF Symbols | SF Symbols, or the app's icon wrapper mapped to the same meanings | an icon set with matching meanings (see `music-app-ui` for media) |
| Sheets with detents | `UISheetPresentationController`, bottom sheets | a bottom drawer or native `<dialog>`, full screen on small viewports |
| Dynamic Type | text styles that scale | `rem` sizes, usable at 200% text zoom |
| Dark mode, Increase Contrast | trait collection, `useColorScheme` | `prefers-color-scheme`, `prefers-contrast` |
| Reduce Motion | `UIAccessibility.isReduceMotionEnabled` | `prefers-reduced-motion` |
| Lock screen and Control Center controls | `MPNowPlayingInfoCenter`, remote commands | Media Session API (`navigator.mediaSession`) |
| Audio session category | `AVAudioSession` `.playback` | `navigator.audioSession.type = "playback"` where supported |

A home-screen web app has no browser chrome: give it its own back paths, keep content clear of the home indicator, and test in standalone mode as well as in Safari.

## Tab bars

[HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)

- Tabs move between top-level sections only; they are not a toolbar for actions.
- Keep every tab enabled, even when its section is empty; explain the empty state inside it.
- One-word labels under each icon; the filled icon variant marks the selected tab.
- The tab bar floats above content at the bottom; let content scroll behind it rather than clipping.
- A persistent accessory (a mini player, a status strip) sits just above the tab bar; the tab bar may minimize on scroll and return at the top.
- Search is usually an action inside a section, not a tab of its own, unless search is the app's main job.

## Navigation

- Large titles at the top of a section's root screen, collapsing to an inline title on scroll.
- Back sits on the leading edge with the previous screen's title; do not hide it behind a custom gesture.
- Keep the swipe from the leading edge working as a shortcut for Back. Nothing of your own (a drawer, a carousel, a scrubber that reaches the edge) should catch it.
- Push for drilling into detail, present a sheet for a scoped task, and keep the two distinct.

## Layout and window sizes

[HIG: Layout](https://developer.apple.com/design/human-interface-guidelines/layout)

- Keep controls and text inside the safe areas, clear of the Dynamic Island, the home indicator and the bars; let backgrounds run to the edges.
- Lay out by the space available (size classes, or container and media queries on the web), not by device or orientation. An iPad window can be as narrow as a phone.
- In wide windows, use the space: a sidebar instead of the tab bar, or list and detail side by side. Do not stretch the phone layout.
- The same features exist at every size; only how much is visible changes.
- The focused field stays visible above the software keyboard, and so does the button that submits it.
- Check the smallest and largest windows first, then the largest text size in the smallest window.

## Typography

[HIG: Typography](https://developer.apple.com/design/human-interface-guidelines/typography)

- Body text is 17 pt by default and nothing goes below 11 pt.
- Use the system text styles (Large Title to Caption) so text follows the user's size setting; a custom typeface has to scale the same way.
- At large sizes, stack what sat side by side, let rows grow, and keep truncation to a minimum. The most important content stays near the top.
- Avoid light weights, above all in small text, and keep to few typefaces.

## Color

[HIG: Color](https://developer.apple.com/design/human-interface-guidelines/color)

- Use the system's semantic colors (label, secondary label, system background, separator) for what they are named for; do not copy their values, which change between releases.
- A custom color comes in light, dark and increased-contrast versions.
- The accent color means "you can press this" or "this is selected". Text that does nothing does not wear it.

## Lists and tables

[HIG: Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)

- A chevron (disclosure indicator) for rows that open a child view; not the info button.
- Swipe actions for the main row mutations (delete, add); keep them also reachable another way.
- In edit mode, drag handles on one consistent side.
- Succinct row labels; truncate in the middle when both ends of a title matter.
- Empty lists show a short explanation and the next step in place.
- Section headers separate groups.
- Selection feedback: a row that navigates stays highlighted while the child view opens; a row that toggles shows a checkmark.

## Context menus

[HIG: Context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus)

- Revealed by a long press; on the web, also give a visible overflow button.
- Only the most likely actions, no scrolling.
- Every item also reachable elsewhere in the UI; the menu is a shortcut.
- Hide unavailable items instead of dimming them.
- Destructive items last, marked destructive (red).
- One level of submenu at most.
- Recognizable symbols for each item.

## Search

[HIG: Search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields)

- Results update as the user types.
- Placeholder text names the scope ("Songs, folders, playlists"), not just "Search".
- Scope categories go in a segmented control right below the field.
- Show recent searches or suggestions before typing.
- An inline filter sits above the list it filters and pins to the top on scroll.
- Do not steal focus into a search field unless the user chose a search-first entry point.

## Progress and loading

[HIG: Progress indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators)

- Indeterminate spinner when the duration is unknown; a determinate bar when the total is known.
- Never leave an indicator frozen.
- Pair it with an accurate description ("Scanning folders"), not "Loading" or "Please wait".
- On failure, replace the indicator with an error that says what happened and offers Retry.
- Pull to refresh on lists that load from a server.

## Sheets and modals

[HIG: Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)

- Resizable sheets have a grabber and medium and large detents; swipe down dismisses.
- A scoped-task sheet has Cancel on the leading edge and Done on the trailing edge.
- One sheet at a time; close the first before presenting another.
- Prefer the medium detent when the user should still see the view behind it.
- Never auto-dismiss a sheet on a timer.

## Buttons

[HIG: Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)

- One or two prominent (filled or tinted) buttons per view at most.
- Show hierarchy with style, not size: keep a control row the same size and vary weight.
- Secondary toggles are outline or monochrome until active, then take the accent tint.
- A loading action shows its spinner inside the button.
- Every button has a pressed state.
- Title case on text buttons ("Add to Playlist").

## Accessibility

[HIG: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)

- 44 × 44 pt minimum tap targets, with about 12 pt padding around bezeled controls and 24 pt around bare ones.
- Every control has an accessible label; sliders also expose their value ("Playback position, 1 minute 23 seconds"); rows read title and detail in one pass.
- WCAG AA contrast: 4.5:1 for normal text, 3:1 only for large text (18 pt or larger, or 14 pt or larger when bold) and for icons and control borders. Never color alone for state; check Increase Contrast.
- Respect Reduce Motion with a static alternative; pair sounds with haptics where the platform allows.
- Hints for non-obvious gestures; no timed dismissals; no surprise autoplay.
- Text scales with Dynamic Type (or 200% zoom on the web) without clipping.

## Materials

- Translucent materials (Liquid Glass on current iOS) belong to bars, sheets and floating controls, not to content. Keep a readable fallback when transparency is reduced or unsupported.

## Checking it

- The Simulator, or Safari's responsive mode for a web app, shows layout: each size, both themes, the largest text, landscape.
- A real device shows what those cannot: reach, gestures, haptics, VoiceOver in use, the silent switch and smoothness. Say which one a result came from.

## Sources

The HIG pages linked above, plus [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) and [Playing audio](https://developer.apple.com/design/human-interface-guidelines/playing-audio).

The choice of topics in Layout, Typography, Color and Checking it follows the iOS reference in [Impeccable](https://github.com/pbakaus/impeccable) by Paul Bakaus (Apache-2.0); the guidance is from Apple's pages.
