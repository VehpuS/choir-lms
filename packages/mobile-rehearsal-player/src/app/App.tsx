import { useEffect } from 'react';

import { DebugLogMarkBar } from './components/debug-log/debug-log-mark-bar';
import { startDebugLog } from './components/debug-log/debug-log-instance';
import { registerAudioDebugLog } from './library/playback/listening-engine/audio-debug-log';
import { usePianoSampleWarmup } from './library/piano/use-piano-sample-warmup';
import { MicrophonePromptHost } from './library/pitch/microphone-choice/microphone-prompt';
import { AppRouter } from './routing/app-router';

export const App = () => {
  // The debug log restores its switch and stored events (it records nothing
  // unless a person turned it on).
  useEffect(() => {
    void startDebugLog();

    return registerAudioDebugLog();
  }, []);

  // The piano's recordings are fetched in the background from the start, so
  // the first key is not waiting on a download (a fresh launch has no cache).
  usePianoSampleWarmup();

  return (
    <>
      <AppRouter />
      <MicrophonePromptHost />
      <DebugLogMarkBar />
    </>
  );
};

export default App;
