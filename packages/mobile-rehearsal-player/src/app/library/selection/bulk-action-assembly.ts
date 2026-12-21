import type { BulkAction } from './bulk-action-model';
import type {
  BulkActionId,
  ResolvedBulkAction,
} from './bulk-action-resolution';

export type BulkActionHandlers = Partial<Record<BulkActionId, () => void>>;

/**
 * Joins the pure resolution (which actions, enabled or not) with the surface's
 * handlers. An action with no handler yet is left off the bar rather than
 * shown dead.
 */
export const assembleBulkActions = (options: {
  handlers: BulkActionHandlers;
  resolved: readonly ResolvedBulkAction[];
}): BulkAction[] =>
  options.resolved.flatMap((action) => {
    const handler = options.handlers[action.id];

    if (!handler) {
      return [];
    }

    return [
      {
        ...(action.disabledReason === undefined
          ? {}
          : { disabledReason: action.disabledReason }),
        ...(action.barLabel === undefined ? {} : { barLabel: action.barLabel }),
        id: action.id,
        isDisabled: action.isDisabled,
        label: action.label,
        onPress: handler,
        tone: action.tone,
      },
    ];
  });
