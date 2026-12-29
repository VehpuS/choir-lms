import type { MockWebFile } from './mock-library-session';

// The stand-in for YouTube's IFrame API: a player that keeps its own clock,
// records the calls it gets and reports state changes as YouTube does.
const IFRAME_API_STUB = `
(function () {
  var stub = (window.__ytStub = { calls: [], players: [] });
  function Player(element, options) {
    var self = this;
    stub.players.push(this);
    this.options = options;
    this.state = -1;
    this.base = 0;
    this.startedAt = 0;
    this.rate = 1;
    this.volume = 100;
    var label = document.createElement('p');
    label.textContent = 'YouTube stand-in ' + options.videoId;
    label.style.color = '#fff';
    element.appendChild(label);
    setTimeout(function () {
      if (options.events && options.events.onReady) {
        options.events.onReady({ target: self });
      }
    }, 50);
  }
  Player.prototype.emit = function (state) {
    this.state = state;
    var events = this.options.events;
    if (events && events.onStateChange) {
      events.onStateChange({ data: state, target: this });
    }
  };
  Player.prototype.getCurrentTime = function () {
    return this.state === 1
      ? this.base + ((performance.now() - this.startedAt) / 1000) * this.rate
      : this.base;
  };
  Player.prototype.playVideo = function () {
    stub.calls.push('playVideo');
    if (this.state === 1) return;
    this.startedAt = performance.now();
    this.emit(1);
  };
  Player.prototype.pauseVideo = function () {
    stub.calls.push('pauseVideo');
    this.base = this.getCurrentTime();
    this.emit(2);
  };
  Player.prototype.seekTo = function (seconds) {
    stub.calls.push('seekTo ' + Math.round(seconds));
    this.base = seconds;
    this.startedAt = performance.now();
  };
  Player.prototype.getDuration = function () { return 60; };
  Player.prototype.getPlayerState = function () { return this.state; };
  Player.prototype.setVolume = function (volume) { this.volume = volume; };
  Player.prototype.setPlaybackRate = function (rate) {
    stub.calls.push('setPlaybackRate ' + rate);
    this.base = this.getCurrentTime();
    this.startedAt = performance.now();
    this.rate = rate;
  };
  Player.prototype.getPlaybackRate = function () { return this.rate; };
  Player.prototype.getAvailablePlaybackRates = function () {
    return [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  };
  Player.prototype.cueVideoById = function (videoId) {
    stub.calls.push('cueVideoById ' + videoId);
    this.base = 0;
    this.emit(5);
  };
  Player.prototype.destroy = function () { stub.calls.push('destroy'); };
  window.YT = { Player: Player, loaded: 1 };
  if (typeof window.onYouTubeIframeAPIReady === 'function') {
    window.onYouTubeIframeAPIReady();
  }
})();
`;

/** Give these as `webFiles`: YouTube's script address then serves the stand-in. */
export const YOUTUBE_PLAYER_STUB_FILES: Record<string, MockWebFile> = {
  'https://www.youtube.com/iframe_api': {
    body: Buffer.from(IFRAME_API_STUB),
    contentType: 'text/javascript',
  },
};
