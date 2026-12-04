import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupRecordings, normalizeCategories, resolveTrackTags } from '../src/services/libraryGroups.js';

test('master defaults support private removal, empty overrides and legacy additions', () => {
  const master = ['Telugu', 'Solo'];
  assert.deepEqual(resolveTrackTags(master), master);
  assert.deepEqual(resolveTrackTags(master, { tags: ['Practice'] }), ['Practice']);
  assert.deepEqual(resolveTrackTags(master, { tags: [] }), []);
  assert.deepEqual(resolveTrackTags(master, ['Practice']), ['Telugu', 'Solo', 'Practice']);
  assert.deepEqual(master, ['Telugu', 'Solo']);
});

test('one recording can belong to multiple categories and a language', () => {
  const tracks = [{ id: 'a', album: 'Tranquil00', categories: ['Telugu', 'Solo', 'Solo'] }];
  const categories = groupRecordings(tracks, 'category');
  assert.deepEqual(categories.map(group => group.title), ['Duet', 'Mashup', 'Solo']);
  assert.equal(categories.find(group => group.title === 'Solo').items.length, 1);
  assert.deepEqual(groupRecordings(tracks, 'language').map(group => group.title), ['Telugu']);
  assert.equal(groupRecordings(tracks, 'album')[0].items[0].id, 'a');
});

test('unknown classifications stay visible and custom category input is normalized', () => {
  assert.deepEqual(normalizeCategories([' telugu ', 'Telugu', '', 'solo', 'My selection']), ['Telugu', 'Solo', 'My selection']);
  assert.ok(groupRecordings([{ id: 'legacy' }], 'category').every(group => group.items.length === 0));
  assert.ok(groupRecordings([{ id: 'legacy', categories: [' '] }], 'category').every(group => group.items.length === 0));
  assert.deepEqual(normalizeCategories(['Mashups', 'mashup']), ['Mashup']);
  assert.equal(groupRecordings([{ id: 'legacy' }], 'album')[0].title, 'Unknown album');
});

test('release retains all unique tracks and R2 playback locations', () => {
  const tracks = JSON.parse(readFileSync(new URL('../public/library-test/tracks.json', import.meta.url)));
  assert.equal(tracks.length, 167);
  assert.equal(new Set(tracks.map(track => track.id)).size, 167);
  assert.equal(groupRecordings(tracks, 'album')[0].items.length, 167);
  for (const track of tracks) {
    assert.equal(track.album, 'Tranquil00');
    assert.equal(new URL(track.playbackUrl).pathname, '/Nirvana/' + track.file);
  }
});
