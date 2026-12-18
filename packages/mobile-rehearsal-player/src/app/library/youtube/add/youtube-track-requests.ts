/** The library folder a track added from YouTube is filed in. */
export type YouTubeTrackRequest = { folderId: string; folderName: string };

type Listener = (request: YouTubeTrackRequest) => void;

// The Files create menu asks for `Add from YouTube`; the host, mounted once
// with the library, opens the sheet.
const listeners = new Set<Listener>();

export const requestYouTubeTrackAdd = (request: YouTubeTrackRequest) => {
  listeners.forEach((listener) => {
    listener(request);
  });
};

export const subscribeToYouTubeTrackRequests = (listener: Listener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
