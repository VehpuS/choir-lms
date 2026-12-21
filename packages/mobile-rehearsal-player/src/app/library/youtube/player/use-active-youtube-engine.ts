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

/**
 * The speed the playing YouTube track actually plays at, or null when no
 * YouTube track plays. YouTube offers set speeds only, so 0.80× plays as 0.75×.
 */
export const usePlayedYouTubeRate = (): number | null => {
  const engine = useSyncExternalStore(
    subscribeActiveCompositeEngine,
    getActiveYouTubeEngine,
    () => null,
  );
  const [rate, setRate] = useState<number | null>(engine?.getRate() ?? null);

  useEffect(() => {
    setRate(engine?.getRate() ?? null);

    if (!engine) {
      return undefined;
    }

    return engine.subscribe(() => setRate(engine.getRate()));
  }, [engine]);

  return rate;
};
