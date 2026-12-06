import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, START, rivalTeam } from '../js/data/maps.js';
import { SPECIES, STARTERS } from '../js/data/species.js';
import { ITEMS } from '../js/data/items.js';
import { TILES, DIRS, walkable, tileAt, mapSize, linkTarget, linkFor, OPP, npcVisible, linkNeeds } from '../js/core/world.js';

const entries = Object.entries(MAPS);

test('every map is a rectangle of known tiles', () => {
  for (const [id, m] of entries) {
    const w = m.rows[0].length;
    m.rows.forEach((r, y) => {
      assert.equal(r.length, w, `${id} row ${y} is ${r.length} wide, expected ${w}`);
      for (const [x, ch] of [...r].entries()) assert.ok(TILES[ch], `${id} (${x},${y}) has unknown tile '${ch}'`);
    });
    assert.ok(m.name, `${id} has a name`);
    assert.ok(m.inside || m.outdoor || m.cave, `${id} says whether it is inside or outside`);
  }
});

test('the starting spot is walkable', () => {
  assert.ok(walkable(tileAt(MAPS[START.map], START.x, START.y)));
});

test('doors match door tiles and lead to interiors with a mat', () => {
  for (const [id, m] of entries) {
    const { w, h } = mapSize(m);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (m.rows[y][x] === 'D') assert.ok(m.doors && m.doors[`${x},${y}`], `${id} door tile at ${x},${y} has no door entry`);
    }
    for (const [k, d] of Object.entries(m.doors || {})) {
      const [x, y] = k.split(',').map(Number);
      assert.equal(tileAt(m, x, y), 'D', `${id} door ${k} is not on a D tile`);
      const to = MAPS[d.to];
      assert.ok(to && to.inside, `${id} door ${k} leads to missing interior ${d.to}`);
      assert.ok(walkable(tileAt(m, x, y + 1)), `${id} door ${k}: the tile below must be walkable`);
    }
    if (m.inside && id !== 'league') {
      assert.ok(m.rows.some(r => r.includes('M')), `${id} has no exit mat`);
      assert.ok(m.entry && walkable(tileAt(m, ...m.entry)), `${id} entry is not walkable`);
    }
  }
});

test('edge links land on walkable tiles and lead back to the same place', () => {
  for (const [id, m] of entries) {
    const { w, h } = mapSize(m);
    for (const dir of Object.keys(DIRS)) {
      // every walkable tile on this edge must have somewhere to go
      const edge = [];
      for (let i = 0; i < (dir === 'up' || dir === 'down' ? w : h); i++) {
        const x = dir === 'left' ? 0 : dir === 'right' ? w - 1 : i;
        const y = dir === 'up' ? 0 : dir === 'down' ? h - 1 : i;
        if (walkable(tileAt(m, x, y)) && tileAt(m, x, y) !== 'M') edge.push([x, y]);
      }
      const link = linkFor(m, dir);
      if (!link) { assert.equal(edge.length, 0, `${id}: walkable ${dir} edge at ${JSON.stringify(edge)} but no link`); continue; }
      assert.ok(MAPS[link.to], `${id} links ${dir} to missing map ${link.to}`);
      assert.ok(edge.length > 0, `${id}: ${dir} link but no walkable edge tile`);
      for (const [x, y] of edge) {
        const t = linkTarget(m, link, x, y);
        const tm = MAPS[t.map];
        assert.ok(walkable(tileAt(tm, t.x, t.y)), `${id} (${x},${y}) ${dir} -> ${t.map} (${t.x},${t.y}) is not walkable`);
        const back = linkFor(tm, OPP[dir]);
        assert.ok(back && back.to === id, `${t.map} has no ${OPP[dir]} link back to ${id}`);
        const r = linkTarget(tm, back, t.x, t.y);
        assert.deepEqual([r.map, r.x, r.y], [id, x, y], `${id} (${x},${y}) -> ${t.map} (${t.x},${t.y}) -> back lands at ${r.map} (${r.x},${r.y})`);
      }
    }
  }
});

test('people, items and signs are placed sensibly', () => {
  for (const [id, m] of entries) {
    const taken = new Set();
    for (const n of m.npcs || []) {
      const ch = tileAt(m, n.x, n.y);
      assert.ok(walkable(ch) && ch !== 'D' && ch !== 'M', `${id} npc ${n.id} stands on '${ch}' at ${n.x},${n.y}`);
      // NPCs that never appear together may share a spot
      const key = `${n.x},${n.y}`;
      if (!n.showIf && !n.hideIf && !n.requires) { assert.ok(!taken.has(key), `${id}: two npcs at ${key}`); taken.add(key); }
      assert.ok(DIRS[n.dir], `${id} npc ${n.id} faces '${n.dir}'`);
      for (const [sp, lvl] of n.team || []) {
        assert.ok(SPECIES[sp], `${id} npc ${n.id} uses unknown species ${sp}`);
        assert.ok(lvl >= 1 && lvl <= 100);
      }
      if (n.team || n.rival) assert.ok(n.pre && n.lose, `${id} trainer ${n.id} needs pre and lose lines`);
      for (const k of Object.keys(n.gift || {})) assert.ok(ITEMS[k], `${id} npc ${n.id} gives unknown item ${k}`);
      if (n.legend) assert.ok(SPECIES[n.legend[0]].legendary, `${id} legend ${n.legend[0]}`);
      if (n.trade) assert.ok(SPECIES[n.trade.want] && SPECIES[n.trade.give]);
      if (n.giftMon) assert.ok(SPECIES[n.giftMon.sp]);
    }
    for (const it of m.items || []) {
      assert.ok(ITEMS[it.item], `${id} item ${it.id} is unknown ${it.item}`);
      const ch = tileAt(m, it.x, it.y);
      assert.ok(walkable(ch) && ch !== 'D', `${id} item ${it.id} on '${ch}'`);
      assert.ok(!taken.has(`${it.x},${it.y}`), `${id} item ${it.id} is on an npc`);
    }
    for (const k of Object.keys(m.signs || {})) {
      const [x, y] = k.split(',').map(Number);
      assert.equal(tileAt(m, x, y), 'S', `${id} sign ${k} is not on an S tile`);
    }
  }
});

test('wild tables use real species and cover every tall-grass map', () => {
  for (const [id, m] of entries) {
    for (const [ch, list] of Object.entries(m.wild || {})) {
      for (const [sp, a, b, w] of list) {
        assert.ok(SPECIES[sp], `${id} wild ${sp}`);
        assert.ok(a <= b && w > 0);
      }
      assert.ok(m.rows.some(r => r.includes(ch)), `${id} has a wild table for '${ch}' but no such tiles`);
    }
    for (const ch of [',', '*']) if (m.rows.some(r => r.includes(ch))) assert.ok(m.wild && m.wild[ch], `${id} has '${ch}' tiles but no wild table`);
    for (const [sp] of m.fish || []) assert.ok(SPECIES[sp]);
    if (m.fish) assert.ok(m.rows.some(r => r.includes('~')), `${id} can fish but has no water`);
  }
});

// walk the world: from a spot, which maps and tiles can be reached with these flags?
function explore(flags, { passVanish = false } = {}) {
  const seen = new Set();
  const q = [[START.map, START.x, START.y]];
  const key = (a, x, y) => `${a}:${x},${y}`;
  seen.add(key(...q[0]));
  // an interior's mat takes you back out of the door you came in by
  const cameFrom = {};
  for (const [oid, om] of entries) for (const [k, d] of Object.entries(om.doors || {})) {
    if (d.to === START.map) { const [dx, dy] = k.split(',').map(Number); (cameFrom[d.to] ||= []).push([oid, dx, dy + 1]); }
  }
  // trainers that vanish once beaten (the League) don't block for good
  const blockedByNpc = (m, x, y) => (m.npcs || []).some(n => n.x === x && n.y === y && npcVisible(n, flags) && !(passVanish && n.vanish));
  while (q.length) {
    const [id, x, y] = q.shift();
    const m = MAPS[id];
    const push = (a, nx, ny) => { const k = key(a, nx, ny); if (!seen.has(k)) { seen.add(k); q.push([a, nx, ny]); } };
    const door = m.doors && m.doors[`${x},${y}`];
    if (door) {
      const to = MAPS[door.to];
      (cameFrom[door.to] ||= []).push([id, x, y + 1]);
      push(door.to, to.entry[0], to.entry[1]);
      // a mat already visited must also lead back out of this new door
      for (let yy = 0; yy < to.rows.length; yy++) for (let xx = 0; xx < to.rows[0].length; xx++) if (to.rows[yy][xx] === 'M' && seen.has(key(door.to, xx, yy))) push(id, x, y + 1);
      continue;
    }
    if (tileAt(m, x, y) === 'M') { for (const [a, bx, by] of cameFrom[id] || []) push(a, bx, by); continue; }
    for (const [d, [dx, dy]] of Object.entries(DIRS)) {
      const nx = x + dx, ny = y + dy;
      const ch = tileAt(m, nx, ny);
      if (ch === null) {
        const link = linkFor(m, d);
        if (link && linkNeeds(link).every(f => flags[f])) { const t = linkTarget(m, link, x, y); push(t.map, t.x, t.y); }
        continue;
      }
      if (ch === 'L' && d === 'down' && walkable(tileAt(m, nx, ny + 1)) && !blockedByNpc(m, nx, ny + 1)) { push(id, nx, ny + 1); continue; }
      if (walkable(ch) && !blockedByNpc(m, nx, ny)) push(id, nx, ny);
    }
  }
  return seen;
}
const mapsIn = seen => new Set([...seen].map(k => k.split(':')[0]));
// interiors are entered from a door, so being able to stand on the door is enough
const reachable = (seen, id, x, y) => [...Object.values(DIRS)].some(([dx, dy]) =>
  seen.has(`${id}:${x + dx},${y + dy}`) ||
  // shop clerks and nurses are spoken to across their counter
  (tileAt(MAPS[id], x + dx, y + dy) === 'C' && seen.has(`${id}:${x + 2 * dx},${y + 2 * dy}`))) || seen.has(`${id}:${x},${y}`);

test('the story gates hold: each badge opens the next area', () => {
  const none = mapsIn(explore({}));
  assert.ok(!none.has('route1'), 'Route 1 is closed until you have a starter');
  const s = mapsIn(explore({ starter: true }));
  for (const id of ['route1', 'fernhollow', 'hall_fern', 'heal', 'mart']) assert.ok(s.has(id), `${id} reachable with a starter`);
  assert.ok(!s.has('whisperwood'), 'Whisperwood needs the Fern Badge');
  const b1 = mapsIn(explore({ starter: true, juniper: true }));
  for (const id of ['whisperwood', 'route2', 'seabreeze', 'hall_sea', 'house_sea1']) assert.ok(b1.has(id), `${id} reachable after badge 1`);
  assert.ok(!b1.has('embercave'), 'Ember Cave needs the Tide Badge');
  const b2 = mapsIn(explore({ starter: true, juniper: true, marlo: true }));
  for (const id of ['embercave', 'cragtop']) assert.ok(b2.has(id));
  assert.ok(!b2.has('victory'), 'Proving Ridge needs all three badges');
  const b3 = mapsIn(explore({ starter: true, juniper: true, marlo: true, vesta: true }));
  for (const id of ['victory', 'league']) assert.ok(b3.has(id));
});

test('every trainer, gift and item can be reached', () => {
  const all = { starter: true, juniper: true, marlo: true, vesta: true, champion: true };
  const seen = explore(all, { passVanish: true });
  for (const [id, m] of entries) {
    if (id === 'starfall') continue; // reached by ferry
    for (const n of m.npcs || []) assert.ok(reachable(seen, id, n.x, n.y), `${id} npc ${n.id} at ${n.x},${n.y} can't be reached`);
    for (const it of m.items || []) assert.ok(reachable(seen, id, it.x, it.y), `${id} item ${it.id} at ${it.x},${it.y} can't be reached`);
  }
});

test('trainers with a line of sight can actually see along it', () => {
  for (const [id, m] of entries) for (const n of m.npcs || []) {
    if (!n.sight) continue;
    const [dx, dy] = DIRS[n.dir];
    assert.ok(walkable(tileAt(m, n.x + dx, n.y + dy)), `${id} trainer ${n.id} faces a wall`);
  }
});

test('every species can be obtained', () => {
  const got = new Set();
  for (const m of Object.values(MAPS)) {
    for (const list of Object.values(m.wild || {})) for (const [sp] of list) got.add(sp);
    for (const [sp] of m.fish || []) got.add(sp);
    for (const n of m.npcs || []) {
      if (n.legend) got.add(n.legend[0]);
      if (n.trade) got.add(n.trade.give);
      if (n.giftMon) got.add(n.giftMon.sp);
    }
  }
  STARTERS.forEach(s => got.add(s)); // one from the lab, the other two from Prof. Hazel after the League
  let grew = true;
  while (grew) {
    grew = false;
    for (const sp of [...got]) { const e = SPECIES[sp].evo; if (e && !got.has(e[1])) { got.add(e[1]); grew = true; } }
  }
  const missing = Object.keys(SPECIES).filter(s => !got.has(s));
  assert.deepEqual(missing, []);
});

test('rival teams exist for every starter', () => {
  for (const n of [1, 2, 3]) {
    const team = rivalTeam(n, ['cindercub', 'blazebear', 'infernox']);
    for (const [sp] of team) assert.ok(SPECIES[sp]);
  }
});
