import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileAll, SONG_DEFS } from '../js/audio.js';
import { MAPS } from '../js/data/maps.js';

test('every song and jingle compiles to valid notes', () => {
  const all = compileAll();
  for (const [name, s] of Object.entries(all)) {
    assert.ok(s.len > 0 && s.len % 16 === 0, name);
    const notes = s.steps.flat().filter(e => e.n != null);
    assert.ok(notes.length > (name.startsWith("j_") ? 2 : 24), `${name} has notes`);
    for (const e of notes) assert.ok(e.n > 20 && e.n < 110, `${name}: note ${e.n} out of range`);
  }
});

test('melodies line up with their chords: eight eighth-notes per bar', () => {
  for (const [name, d] of Object.entries(SONG_DEFS)) {
    const bars = d.lead.split('|').map(b => b.trim().split(/\s+/));
    for (const [i, b] of bars.entries()) assert.equal(b.length, 8, `${name} bar ${i + 1}`);
    assert.equal(bars.length, d.chords.split(/\s+/).length, `${name}: one chord per bar`);
  }
});

test('every map plays a song that exists', () => {
  for (const [id, m] of Object.entries(MAPS)) assert.ok(SONG_DEFS[m.music], `${id} music '${m.music}'`);
});
