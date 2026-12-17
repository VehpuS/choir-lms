import { useEffect, useState, useSyncExternalStore } from 'react';

import {
  getActiveCompositeEngine,
  getActiveEngineKind,
  subscribeActiveCompositeEngine,
} from '../../composite/playback/active-composite';
import type {
  YouTubeEngine,
  YouTubeEngineIssue,
} from '../engine/youtube-engine';

const getActiveYouTubeEngine = (): YouTubeEngine | null =>
  getActiveEngineKind() === 'youtube'
    ? (getActiveCompositeEngine() as YouTubeEngine | null)
    : null;

/** The YouTube engine playing now, and why it stopped short, if it did. */
export const useActiveYouTubeEngine = (): {
  engine: YouTubeEngine | null;
  issue: YouTubeEngineIssue | null;
} => {
  const engine = useSyncExternalStore(
    subscribeActiveCompositeEngine,
    getActiveYouTubeEngine,
    () => null,
  );
  const [issue, setIssue] = useState<YouTubeEngineIssue | null>(
    engine?.getIssue() ?? null,
  );

  useEffect(() => {
    setIssue(engine?.getIssue() ?? null);

    if (!engine) {
      return undefined;
    }

    return engine.subscribe(() => setIssue(engine.getIssue()));
  }, [engine]);

  return { engine, issue };
};
