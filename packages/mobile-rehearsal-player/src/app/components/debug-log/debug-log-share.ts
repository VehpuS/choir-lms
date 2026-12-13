/** Downloading and copying the log need a browser; native follows later. */
export const canShareDebugLog = (): boolean => false;

export const downloadDebugLog = (_text: string, _fileName: string): boolean =>
  false;

export const copyDebugLog = async (_text: string): Promise<boolean> => false;
