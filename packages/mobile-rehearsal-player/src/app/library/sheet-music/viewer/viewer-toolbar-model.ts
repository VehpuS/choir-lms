import type {
  PracticeToolRow,
  PracticeToolsModel,
} from '../../practice-tools/practice-tools-model';

/**
 * Below this window width the zoom value gives its room to the buttons, so the
 * toolbar's seven 44-point buttons stay on one row down to a 390 px phone.
 */
export const NARROW_TOOLBAR_MAX_WIDTH = 427;

export const isNarrowToolbar = (windowWidth: number): boolean =>
  windowWidth < NARROW_TOOLBAR_MAX_WIDTH;

/**
 * The tools that stand beside the score when nothing is loaded to play:
 * `Pitch detection`, then `Piano`. `Recording` records over a track, so it has
 * no place here.
 */
export const listDirectPracticeTools = (
  model: Pick<PracticeToolsModel, 'rows'>,
): PracticeToolRow[] =>
  (['pitch', 'piano'] as const).flatMap((id) =>
    model.rows.filter((row) => row.id === id),
  );
