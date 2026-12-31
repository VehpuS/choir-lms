import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  REQUIRED_PERMISSIONS,
  parseAgentPermissionAnswers,
  type AgentPermission,
  type AgentPermissionAnswer,
  type AgentPermissionAnswers,
} from './agent-permission-model';

export const AGENT_PERMISSIONS_KEY = 'choirlms.agent-tools.permissions';

type AnswerStorage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

/**
 * `dismissed`: the user closed the question without answering, so it is a no
 * for this call only. `cancelled`: the agent gave up waiting.
 */
type AskOutcome = AgentPermissionAnswer | 'dismissed' | 'cancelled';

/** How a request ended, and which permission decided it. */
export type AgentPermissionOutcome = {
  outcome: AskOutcome;
  permission: AgentPermission;
};

type Waiter = {
  permission: AgentPermission;
  resolve: (outcome: AskOutcome) => void;
};

type AgentPermissionState = {
  answers: AgentPermissionAnswers;
  /** The question on screen, if an agent's call is waiting for one. */
  asking: AgentPermission | null;
};

/**
 * The user's answers, live for the sheet, Settings and the tools. An agent's
 * call waits here until the user answers, and calls that need the same answer
 * share one question.
 */
export const createAgentPermissionStore = (
  storage: AnswerStorage = AsyncStorage,
) => {
  let state: AgentPermissionState = { answers: {}, asking: null };
  let waiters: readonly Waiter[] = [];
  let hydration: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const publish = (answers: AgentPermissionAnswers) => {
    state = { answers, asking: waiters[0]?.permission ?? null };
    listeners.forEach((listener) => {
      listener();
    });
  };

  const hydrate = () => {
    hydration ??= storage
      .getItem(AGENT_PERMISSIONS_KEY)
      .then((stored) => parseAgentPermissionAnswers(JSON.parse(stored ?? '{}')))
      // Unreadable answers are asked again.
      .catch(() => ({}))
      .then(publish);

    return hydration;
  };

  /** Ends every call that waits for this permission. */
  const settle = (
    permission: AgentPermission,
    outcome: AskOutcome,
    answers: AgentPermissionAnswers,
  ) => {
    const settled = waiters.filter(
      (waiter) => waiter.permission === permission,
    );

    waiters = waiters.filter((waiter) => waiter.permission !== permission);
    publish(answers);
    settled.forEach(({ resolve }) => {
      resolve(outcome);
    });
  };

  const ask = (permission: AgentPermission, signal?: AbortSignal) => {
    const answer = state.answers[permission];

    if (answer) {
      return Promise.resolve<AskOutcome>(answer);
    }

    return new Promise<AskOutcome>((resolve) => {
      const waiter: Waiter = { permission, resolve };

      if (signal?.aborted) {
        resolve('cancelled');
        return;
      }

      signal?.addEventListener(
        'abort',
        () => {
          waiters = waiters.filter((other) => other !== waiter);
          publish(state.answers);
          resolve('cancelled');
        },
        { once: true },
      );
      waiters = [...waiters, waiter];
      publish(state.answers);
    });
  };

  return {
    /** Closes the question without an answer; the next call asks again. */
    dismiss: (permission: AgentPermission) => {
      settle(permission, 'dismissed', state.answers);
    },
    getSnapshot: () => state,
    hydrate,
    /** Resolves once the user has allowed or refused what the call needs. */
    request: async (
      permission: AgentPermission,
      signal?: AbortSignal,
    ): Promise<AgentPermissionOutcome> => {
      await hydrate();

      for (const needed of REQUIRED_PERMISSIONS[permission]) {
        const outcome = await ask(needed, signal);

        if (outcome !== 'allowed') {
          return { outcome, permission: needed };
        }
      }

      return { outcome: 'allowed', permission };
    },
    /** Keeps an answer, from the sheet or Settings. */
    set: async (permission: AgentPermission, answer: AgentPermissionAnswer) => {
      // A change before the first read must not be overwritten by it.
      await hydrate();

      const answers = { ...state.answers, [permission]: answer };

      settle(permission, answer, answers);
      await storage
        .setItem(AGENT_PERMISSIONS_KEY, JSON.stringify(answers))
        // The answer holds until the app closes, and is asked again after.
        .catch(() => undefined);
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type AgentPermissionStore = ReturnType<
  typeof createAgentPermissionStore
>;

export const agentPermissionStore = createAgentPermissionStore();

export const useAgentPermissions = () =>
  useSyncExternalStore(
    agentPermissionStore.subscribe,
    agentPermissionStore.getSnapshot,
    agentPermissionStore.getSnapshot,
  );
