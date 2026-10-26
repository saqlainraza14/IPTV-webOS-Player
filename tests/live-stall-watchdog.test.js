var assert = require("assert");
var startLiveStallWatchdog = require("../live-stall-watchdog");

function withFakeClock(run) {
  var now = 0;
  var intervals = [];
  var originalSetInterval = global.setInterval;
  var originalClearInterval = global.clearInterval;
  var originalDateNow = Date.now;

  global.setInterval = function (callback, delay) {
    intervals.push({ callback: callback, delay: delay, cleared: false });
    return intervals.length;
  };
  global.clearInterval = function (id) {
    if (intervals[id - 1]) {
      intervals[id - 1].cleared = true;
    }
  };
  Date.now = function () {
    return now;
  };

  try {
    run(function (seconds) {
      now += seconds * 1000;
      intervals.forEach(function (interval) {
        if (!interval.cleared) {
          interval.callback();
        }
      });
    }, intervals);
  } finally {
    global.setInterval = originalSetInterval;
    global.clearInterval = originalClearInterval;
    Date.now = originalDateNow;
  }
}

withFakeClock(function (tick, intervals) {
  var video = { currentTime: 12, paused: false, seeking: false, readyState: 2 };
  var reconnects = 0;
  var timer = startLiveStallWatchdog(
    video,
    function () {
      return true;
    },
    function () {
      reconnects += 1;
      global.clearInterval(timer);
    }
  );

  assert.strictEqual(intervals[0].delay, 1000);
  video.readyState = 1;
  for (var i = 0; i < 9; i += 1) {
    tick(1);
  }
  assert.strictEqual(reconnects, 0, "brief stalls should not reconnect");
  tick(1);
  assert.strictEqual(reconnects, 1, "a 10-second stall should reconnect even with low readyState");
  tick(1);
  assert.strictEqual(reconnects, 1, "a persistent stall should trigger only one reconnect");
});

withFakeClock(function (tick) {
  var video = { currentTime: 5, paused: false, seeking: false, readyState: 1 };
  var reconnects = 0;
  startLiveStallWatchdog(video, function () {
    return true;
  }, function () {
    reconnects += 1;
  });

  for (var i = 0; i < 4; i += 1) {
    tick(1);
  }
  video.currentTime = 5.5;
  tick(1);
  for (var i = 0; i < 9; i += 1) {
    tick(1);
  }
  assert.strictEqual(reconnects, 0, "progress should reset the stall timer");
  tick(1);
  assert.strictEqual(reconnects, 1, "a new sustained stall should reconnect");
});

withFakeClock(function (tick) {
  var video = { currentTime: 10, paused: true, seeking: false, readyState: 1 };
  var reconnects = 0;
  startLiveStallWatchdog(video, function () {
    return true;
  }, function () {
    reconnects += 1;
  });

  tick(60);
  assert.strictEqual(reconnects, 0, "a user-paused stream should not reconnect");
  video.paused = false;
  for (var i = 0; i < 9; i += 1) {
    tick(1);
  }
  assert.strictEqual(reconnects, 0, "resumed playback gets a fresh stall window");
  tick(1);
  assert.strictEqual(reconnects, 1, "a resumed stream that remains stalled should reconnect");
});

withFakeClock(function (tick, intervals) {
  var active = true;
  var video = { currentTime: 0, paused: false, seeking: false, readyState: 1 };
  startLiveStallWatchdog(video, function () {
    return active;
  }, function () {});

  active = false;
  tick(1);
  assert.strictEqual(intervals[0].cleared, true, "inactive players should stop their watchdog");
});

console.log("Live stall watchdog tests passed (4 cases).");
