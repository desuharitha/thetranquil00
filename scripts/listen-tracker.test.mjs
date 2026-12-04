import test from 'node:test';
import assert from 'node:assert/strict';
import { createListenTracker } from '../src/player/listenTracker.js';

function playback(duration = 120) {
  let counts = 0;
  const tracker = createListenTracker(() => counts++);
  return {
    sample(now, position, extra = {}) {
      tracker.sample({ now: now * 1000, position, duration, rate: 1, active: true, seeking: false, ...extra });
    },
    count: () => counts,
  };
}

test('counts once after 30 actual seconds, including repeated time events', () => {
  const player = playback();
  for (let second = 0; second <= 60; second++) player.sample(second, second);
  assert.equal(player.count(), 1);
});

test('pause and buffering time earn no credit', () => {
  const player = playback();
  player.sample(0, 0);
  player.sample(10, 10, { active: false });
  player.sample(110, 10, { active: false });
  player.sample(111, 10);
  player.sample(130, 29);
  assert.equal(player.count(), 0);
  player.sample(131, 30);
  assert.equal(player.count(), 1);
});

test('seeking to the end never counts a short recording', () => {
  const player = playback(20);
  player.sample(0, 0);
  player.sample(2, 2);
  player.sample(3, 19, { seeking: true, active: false });
  player.sample(4, 19);
  player.sample(5, 20, { ended: true, active: false });
  assert.equal(player.count(), 0);
});

test('short completed recordings count, partial ones do not', () => {
  const player = playback(12);
  player.sample(0, 0);
  player.sample(11, 11);
  assert.equal(player.count(), 0);
  player.sample(12, 12, { ended: true, active: false });
  assert.equal(player.count(), 1);
});

test('unexpected time jumps and double-speed playback cannot shortcut 30 listening seconds', () => {
  const player = playback();
  player.sample(0, 0);
  player.sample(1, 80);
  assert.equal(player.count(), 0);
  const fast = playback();
  for (let second = 0; second < 30; second++) fast.sample(second, second * 2, { rate: 2 });
  assert.equal(fast.count(), 0);
  fast.sample(30, 60, { rate: 2 });
  assert.equal(fast.count(), 1);
});
