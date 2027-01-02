import {
  combineNoteRanges,
  extractPartNoteRanges,
  extractPartTransposes,
  extractScoreBars,
  extractScoreParts,
  resolvePartSelection,
  type ResolvedPartSelection,
  type ScorePart,
  type PartSelectionRequest,
} from '@org/audio-library-models';

import {
  buildScoreStaves,
  createScoreMarksMap,
  fillBarEdges,
  type ScoreStaff,
} from '../marks/placing/score-marks-map';
import {
  computeBarScrollLeft,
  readBarOffsets,
  type MeasureRow,
} from './bar-offsets';
import { createLayoutListeners } from './layout-listeners';
import { resolveVisibilityFlags } from './part-visibility';
import { tagScoreNoteheads } from './score-note-tags';
import {
  buildStaffBands,
  findPartNameAtY,
  flattenStaffNames,
  type StaffBand,
} from './staff-bands';
import {
  createSegmentedStrip,
  type SegmentedStrip,
  type StripHost,
  type StripStage,
} from './segmented-strip.web';
import { shouldSegment } from './strip-segments';
import type { MusicXmlContainer } from './musicxml-renderer';
import type {
  MusicXmlRenderer,
  ScoreRenderResult,
  ScoreRendering,
} from './sheet-music-renderer';

// The app's TypeScript config carries no DOM library, so the slice of the
// OpenSheetMusicDisplay API used here is described structurally.
type OsmdInstrument = { Staves: readonly unknown[]; Visible: boolean };
type OsmdStaffLine = {
  PositionAndShape: { AbsolutePosition: { y: number } };
  StaffHeight: number;
};
type OsmdInstance = {
  GraphicSheet: {
    MeasureList: readonly MeasureRow[];
    MusicPages: readonly {
      MusicSystems: readonly { StaffLines: readonly OsmdStaffLine[] }[];
    }[];
  };
  Sheet: { Instruments: OsmdInstrument[] };
  clear(): void;
  load(musicXml: string): Promise<unknown>;
  render(): void;
  setOptions(options: Record<string, unknown>): void;
  zoom: number;
};
type OsmdModule = {
  OpenSheetMusicDisplay: new (
    container: unknown,
    options: {
      autoResize: boolean;
      drawTitle: boolean;
      renderSingleHorizontalStaffline: boolean;
    },
  ) => OsmdInstance;
};

// The slice of a DOM element used to measure the drawing.
type DrawnSvg = {
  getBoundingClientRect(): { height: number; width: number };
  style: { display: string };
};
type Measurable = { querySelector(selector: string): DrawnSvg | null };
type StageBuilder = {
  ownerDocument: { createElement(tag: 'div'): StripStage };
};

const DEFAULT_ZOOM = 1;
// The score's own drawing; the marks over it are drawings in the same element.
const SCORE_SVG_SELECTOR = 'svg[id^="osmdSvgPage"]';
// OpenSheetMusicDisplay lays out in units of ten pixels at zoom 1.
const UNIT_PX = 10;
// Where a long score is drawn before its runs are copied into the strip: laid
// out like a normal element but out of sight.
const STAGE_STYLE =
  'position:absolute;left:-100000px;top:0;width:4000px;visibility:hidden;';

// An inline SVG sits on its line's baseline, which leaves a few pixels under it
// that make a score fitted exactly to the height scroll vertically.
const removeBaselineGap = (container: Measurable) => {
  const svg = container.querySelector(SCORE_SVG_SELECTOR);

  if (svg) {
    svg.style.display = 'block';
  }
};

// Where each drawn staff sits, matched to the part it belongs to, from the
// last drawing. Positions do not depend on the zoom or on which run of a long
// score was drawn last, so this holds until the part selection changes.
const readStaves = (
  osmd: OsmdInstance,
  visibleParts: readonly ScorePart[],
): { bands: StaffBand[]; staves: ScoreStaff[] } => {
  const lines = (
    osmd.GraphicSheet.MusicPages[0]?.MusicSystems[0]?.StaffLines ?? []
  ).map((line) => ({
    height: line.StaffHeight * UNIT_PX,
    y: line.PositionAndShape.AbsolutePosition.y * UNIT_PX,
  }));
  const shown = osmd.Sheet.Instruments.filter(({ Visible }) => Visible);
  const parts = visibleParts.map(({ id, name }, index) => ({
    id,
    name,
    staffCount: shown[index]?.Staves.length ?? 0,
  }));
  const names = flattenStaffNames(parts, lines.length);

  return {
    bands: names ? buildStaffBands(lines, names) : [],
    staves: buildScoreStaves(lines, parts),
  };
};

const failed = (reason: 'invalid-score'): ScoreRenderResult => ({
  reason,
  status: 'failed',
});

/**
 * Draws MusicXML into a DOM element with OpenSheetMusicDisplay (VexFlow), which
 * is imported on demand so it never reaches the startup bundle. Hidden parts
 * are switched off before drawing, so they are not laid out at all.
 */
export const createMusicXmlRenderer =
  (): MusicXmlRenderer<MusicXmlContainer> => ({
    async render({ container, musicXml, selection, zoom = DEFAULT_ZOOM }) {
      const parts = extractScoreParts(musicXml);

      if (parts.length === 0) {
        return failed('invalid-score');
      }

      try {
        const { OpenSheetMusicDisplay } =
          (await import('opensheetmusicdisplay')) as unknown as OsmdModule;
        const host = container as { innerHTML: string };
        const bars = extractScoreBars(musicXml);
        const totalBars = bars.barCount;
        // A long score is drawn in runs of bars, only those near the viewport;
        // an ordinary arrangement is one drawing, as it always was.
        const stage = shouldSegment(totalBars)
          ? (container as StageBuilder).ownerDocument.createElement('div')
          : undefined;

        if (stage) {
          stage.style.cssText = STAGE_STYLE;
        }

        // The whole score is one long system that scrolls sideways, as a singer
        // reads it, instead of lines that wrap at the pane's width: on a phone
        // that wrap leaves about a bar per line and a very tall page. Its size
        // does not depend on the pane's width, so nothing reflows on a resize.
        // OpenSheetMusicDisplay stops at 32,768 px and wraps past that.
        const osmd = new OpenSheetMusicDisplay(stage ?? container, {
          autoResize: false,
          drawTitle: false,
          renderSingleHorizontalStaffline: true,
        });

        await osmd.load(musicXml);

        // The part list and the renderer's instruments describe the same file; if
        // they ever disagree, draw everything rather than hide the wrong staves.
        const canFilter = osmd.Sheet.Instruments.length === parts.length;
        const transposes = extractPartTransposes(musicXml);
        // Marks each drawn notehead with its sounding pitch so a tap can find
        // it; the mark survives the strip copying a run's SVG into its slot.
        const tagNotes = () => {
          try {
            tagScoreNoteheads({
              instruments: osmd.Sheet.Instruments,
              measures: osmd.GraphicSheet.MeasureList as unknown as Parameters<
                typeof tagScoreNoteheads
              >[0]['measures'],
              transposes,
            });
          } catch (error) {
            // Tapping notes is an extra: a score must still draw without it.
            console.error('Could not mark noteheads for tapping', error);
          }
        };
        const draw = (
          next: PartSelectionRequest | undefined,
        ): ResolvedPartSelection => {
          const resolved = resolvePartSelection(
            parts,
            canFilter ? next : 'all',
          );
          const flags = resolveVisibilityFlags(parts, resolved);

          osmd.Sheet.Instruments.forEach((instrument, index) => {
            instrument.Visible = flags[index] ?? true;
          });
          if (stage) {
            if (strip) {
              strip.redraw();
            } else {
              strip = createSegmentedStrip({
                afterRender: tagNotes,
                host: container as StripHost,
                onLayout: layout.notify,
                osmd,
                stage,
                totalBars,
                zoom: osmd.zoom,
              });
            }
          } else {
            osmd.render();
            tagNotes();
            removeBaselineGap(container as Measurable);
            barOffsets = readBarOffsets(
              osmd.GraphicSheet.MeasureList,
              1,
              totalBars,
            );
          }

          const read = readStaves(osmd, resolved.visible);

          staffBands = read.bands;
          staves = read.staves;
          layout.notify();

          return resolved;
        };

        let strip: SegmentedStrip | undefined;
        // Where each bar starts in a single drawing, in pixels at zoom 1.
        let barOffsets = new Map<number, number>();
        let staffBands: StaffBand[] = [];
        let staves: ScoreStaff[] = [];
        const layout = createLayoutListeners();
        const measureDrawing = () =>
          (container as Measurable)
            .querySelector(SCORE_SVG_SELECTOR)
            ?.getBoundingClientRect();

        osmd.zoom = zoom;
        let resolved = draw(selection);

        // Each part's sounding range, read once from the text; the viewer asks
        // for the union of the parts shown.
        const partNoteRanges = extractPartNoteRanges(musicXml);

        const rendering: ScoreRendering = {
          bars,
          applySelection(next) {
            resolved = draw(next);
            return resolved;
          },
          noteRange() {
            return combineNoteRanges(
              resolved.visible.map(
                (part) => partNoteRanges[part.index] ?? null,
              ),
            );
          },
          dispose() {
            if (strip) {
              strip.dispose();
              return;
            }

            osmd.clear();
            // `clear` resets the layout but leaves the drawn SVG in the host.
            host.innerHTML = '';
          },
          naturalHeight() {
            if (strip) {
              return strip.naturalHeight();
            }

            return (measureDrawing()?.height ?? 0) / osmd.zoom;
          },
          marksMap() {
            const currentZoom = osmd.zoom;

            if (strip) {
              const barEdges = strip.barEdges();

              return createScoreMarksMap({
                barEdges,
                height: strip.naturalHeight() * currentZoom,
                staves,
                width: barEdges[barEdges.length - 1] ?? 0,
                zoom: currentZoom,
              });
            }

            const size = measureDrawing() ?? { height: 0, width: 0 };

            return createScoreMarksMap({
              barEdges: fillBarEdges({
                barCount: totalBars,
                firstBar: 1,
                offsets: barOffsets,
                width: size.width / currentZoom,
              }).map((edge) => edge * currentZoom),
              height: size.height,
              staves,
              width: size.width,
              zoom: currentZoom,
            });
          },
          onLayoutChange: layout.onLayoutChange,
          parts: parts as readonly ScorePart[],
          get resolved() {
            return resolved;
          },
          partNameAtY(y) {
            return findPartNameAtY(staffBands, y / osmd.zoom);
          },
          scrollToBar(barIndex) {
            if (strip) {
              strip.scrollToBar(barIndex);
              return;
            }

            (container as { scrollLeft: number }).scrollLeft =
              computeBarScrollLeft({
                barOffset: barOffsets.get(barIndex) ?? 0,
                zoom: osmd.zoom,
              });
          },
          setZoom(next) {
            if (strip) {
              strip.setZoom(next);
              return;
            }

            osmd.zoom = next;
            osmd.render();
            tagNotes();
            removeBaselineGap(container as Measurable);
            layout.notify();
          },
        };

        return { rendering, status: 'rendered' };
      } catch {
        return failed('invalid-score');
      }
    },
  });
