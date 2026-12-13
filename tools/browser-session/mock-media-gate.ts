// Lets a scenario control the mock Drive's media answers: hold a file's
// download until the scenario releases it, fail the next request for a file
// with a status, and see which files were asked for and with what range.
// Pass it as `mediaGate` on an authorised `MockDriveAccount`.

type Held = { promise: Promise<void>; release: () => void };

export type MockMediaRequest = { fileId: string; range?: string };

export type MockMediaGate = {
  /** Holds every download of `fileId` until `release`. */
  hold: (fileId: string) => void;
  release: (fileId: string) => void;
  /** Answers the next download of `fileId` with `status` instead of the file. */
  failNext: (fileId: string, status: number) => void;
  /** Media requests in the order they arrived. */
  requests: MockMediaRequest[];
  /** Called by the mock Drive for each media request: a status to fail with, or null to serve. */
  pass: (request: MockMediaRequest) => Promise<number | null>;
};

export const createMockMediaGate = (): MockMediaGate => {
  const held = new Map<string, Held>();
  const failures = new Map<string, number>();
  const requests: MockMediaRequest[] = [];

  return {
    failNext: (fileId, status) => {
      failures.set(fileId, status);
    },
    hold: (fileId) => {
      if (held.has(fileId)) {
        return;
      }

      let release: () => void = () => undefined;
      const promise = new Promise<void>((resolve) => {
        release = resolve;
      });

      held.set(fileId, { promise, release });
    },
    async pass(request) {
      requests.push(request);

      const status = failures.get(request.fileId);

      if (status !== undefined) {
        failures.delete(request.fileId);

        return status;
      }

      await held.get(request.fileId)?.promise;

      return null;
    },
    release: (fileId) => {
      held.get(fileId)?.release();
      held.delete(fileId);
    },
    requests,
  };
};
