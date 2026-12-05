// Types, their colours and the matchup chart.

export const TYPES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Rock', 'Air', 'Shadow', 'Frost', 'Toxic', 'Brawl', 'Mystic'];

export const TYPE_COLORS = {
  Normal: '#a8a77a', Fire: '#ee8130', Water: '#6390f0', Grass: '#7ac74c',
  Electric: '#e8bf1c', Rock: '#b6a136', Air: '#a98ff3', Shadow: '#705786',
  Frost: '#5fc8c8', Toxic: '#a33ea1', Brawl: '#c22e28', Mystic: '#f95587',
};

// attacker -> defender -> multiplier (anything missing is 1)
export const CHART = {
  Normal:   { Rock: .5, Shadow: .5 },
  Fire:     { Grass: 2, Frost: 2, Fire: .5, Water: .5, Rock: .5 },
  Water:    { Fire: 2, Rock: 2, Water: .5, Grass: .5 },
  Grass:    { Water: 2, Rock: 2, Fire: .5, Grass: .5, Air: .5, Toxic: .5 },
  Electric: { Water: 2, Air: 2, Electric: .5, Grass: .5, Rock: .5 },
  Rock:     { Fire: 2, Air: 2, Electric: 2, Frost: 2, Toxic: 2, Grass: .5, Brawl: .5 },
  Air:      { Grass: 2, Brawl: 2, Electric: .5, Rock: .5 },
  Shadow:   { Normal: 2, Air: 2, Mystic: 2, Shadow: .5, Electric: .5, Brawl: .5 },
  Frost:    { Grass: 2, Air: 2, Fire: .5, Water: .5, Frost: .5 },
  Toxic:    { Grass: 2, Mystic: 2, Toxic: .5, Rock: .5, Shadow: .5 },
  Brawl:    { Normal: 2, Rock: 2, Frost: 2, Shadow: 2, Air: .5, Toxic: .5, Mystic: .5 },
  Mystic:   { Brawl: 2, Toxic: 2, Mystic: .5, Shadow: .5 },
};

/** Multiplier for a move of type `atk` against a defender with one or two types. */
export function effectiveness(atk, defTypes) {
  let m = 1;
  for (const d of defTypes) m *= (CHART[atk] && CHART[atk][d]) ?? 1;
  return m;
}
