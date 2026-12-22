/** A video YouTube will not play here: removed, private or not embeddable. */
export class YouTubeUnavailableError extends Error {
  readonly errorCode: number;

  constructor(errorCode: number) {
    super('This video cannot be played here.');
    this.name = 'YouTubeUnavailableError';
    this.errorCode = errorCode;
  }
}
