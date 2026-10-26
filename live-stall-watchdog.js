(function (root) {
  "use strict";

  function startLiveStallWatchdog(video, isActive, onStall) {
    var stallTimeout = 10000;
    var lastTime = Number(video.currentTime) || 0;
    var lastProgressAt = Date.now();
    var hasProgressed = lastTime > 0;
    var hasTriggered = false;
    var timer;

    timer = setInterval(function () {
      var currentTime;
      var now;

      if (hasTriggered) {
        return;
      }
      if (!isActive()) {
        clearInterval(timer);
        return;
      }
      if (video.paused || video.seeking) {
        lastTime = Number(video.currentTime) || 0;
        lastProgressAt = Date.now();
        return;
      }

      currentTime = Number(video.currentTime) || 0;
      now = Date.now();
      if (Math.abs(currentTime - lastTime) > 0.1) {
        lastTime = currentTime;
        lastProgressAt = now;
        hasProgressed = true;
        return;
      }

      if (hasProgressed && now - lastProgressAt >= stallTimeout) {
        hasTriggered = true;
        onStall();
      }
    }, 1000);

    return timer;
  }

  root.TVNLiveStallWatchdog = startLiveStallWatchdog;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = startLiveStallWatchdog;
  }
})(typeof window !== "undefined" ? window : this);
