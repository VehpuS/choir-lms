import type { FolderBrowserCreateFolderIssue } from './types';

export type FolderPickerIssue = { message: string; title: string };

/** What the caller's choose reports: done, or a conflict with an optional way out. */
export type FolderPickerChooseResult =
  | { status: 'done' }
  | {
      status: 'issue';
      issue: FolderPickerIssue;
      /** A one-tap recovery (`Use "Altos (2)"`) that tries again. */
      recovery?: FolderPickerRecovery;
    };

export type FolderPickerRecovery = {
  label: string;
  run: () => Promise<FolderPickerChooseResult>;
};

/**
 * Where a picker is between opening and closing: browsing, committing, showing
 * a conflict above the footer, or naming a new folder in the folder shown.
 */
export type FolderPickerFlowState =
  | { kind: 'browsing' }
  | { kind: 'choosing' }
  | { kind: 'issue'; issue: FolderPickerIssue; recovery?: FolderPickerRecovery }
  | { kind: 'naming'; name: string; issue?: FolderBrowserCreateFolderIssue }
  | { kind: 'creating'; name: string };

export type FolderPickerFlowAction =
  | { type: 'choose-started' }
  | { type: 'choose-finished'; result: FolderPickerChooseResult }
  /** A commit threw; it reads as a conflict with no recovery. */
  | { type: 'choose-failed'; issue: FolderPickerIssue }
  | { type: 'new-folder-started' }
  | { type: 'name-changed'; name: string }
  | { type: 'create-started' }
  | { type: 'create-failed'; issue: FolderBrowserCreateFolderIssue }
  | { type: 'create-finished' }
  /** Cancel on a card, or moving to another folder: back to browsing. */
  | { type: 'dismissed' };

export const INITIAL_FOLDER_PICKER_FLOW: FolderPickerFlowState = {
  kind: 'browsing',
};

export const folderPickerFlowReducer = (
  state: FolderPickerFlowState,
  action: FolderPickerFlowAction,
): FolderPickerFlowState => {
  switch (action.type) {
    case 'choose-started':
      return state.kind === 'choosing' || state.kind === 'creating'
        ? state
        : { kind: 'choosing' };
    case 'choose-finished':
      return action.result.status === 'done'
        ? INITIAL_FOLDER_PICKER_FLOW
        : {
            issue: action.result.issue,
            kind: 'issue',
            recovery: action.result.recovery,
          };
    case 'choose-failed':
      return { issue: action.issue, kind: 'issue' };
    case 'new-folder-started':
      return state.kind === 'browsing' || state.kind === 'issue'
        ? { kind: 'naming', name: '' }
        : state;
    case 'name-changed':
      // Typing clears the clash, so the card reads as a fresh attempt.
      return state.kind === 'naming'
        ? { kind: 'naming', name: action.name }
        : state;
    case 'create-started':
      return state.kind === 'naming' && state.name.trim()
        ? { kind: 'creating', name: state.name }
        : state;
    case 'create-failed':
      return state.kind === 'creating'
        ? { issue: action.issue, kind: 'naming', name: state.name }
        : state;
    case 'create-finished':
      return INITIAL_FOLDER_PICKER_FLOW;
    case 'dismissed':
      return state.kind === 'choosing' || state.kind === 'creating'
        ? state
        : INITIAL_FOLDER_PICKER_FLOW;
  }
};

/** True while the caller or the source is working; the footer waits. */
export const isFolderPickerBusy = (state: FolderPickerFlowState) =>
  state.kind === 'choosing' || state.kind === 'creating';
