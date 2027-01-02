import type { MarksBackend } from './marks-backend-types';

/** The native app has no sheet music viewer yet, so nothing to mark. */
export const createMarksBackend = (): MarksBackend | null => null;
