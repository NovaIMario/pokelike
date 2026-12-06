// Items. kind: orb | heal | cure | revive | repel | key
export const ITEMS = {
  orb:      { name: 'Capture Orb', kind: 'orb', mult: 1, price: 200, desc: 'Throw it at a weakened wild Wildling to catch it.' },
  greatorb: { name: 'Sure Orb', kind: 'orb', mult: 1.5, price: 600, desc: 'A better orb. 1.5x the catch chance.' },
  primeorb: { name: 'Prime Orb', kind: 'orb', mult: 2, price: 1200, desc: 'The best orb money can buy. 2x the catch chance.' },
  potion:   { name: 'Potion', kind: 'heal', amount: 20, price: 300, desc: 'Restores 20 HP.' },
  super:    { name: 'Tonic', kind: 'heal', amount: 60, price: 700, desc: 'Restores 60 HP.' },
  hyper:    { name: 'Max Tonic', kind: 'heal', amount: 9999, price: 2000, desc: 'Restores all HP.' },
  remedy:   { name: 'Remedy', kind: 'cure', price: 400, desc: 'Cures burns, poison, paralysis, sleep and freezing.' },
  revive:   { name: 'Revival Herb', kind: 'revive', price: 1500, desc: 'Revives a fainted Wildling with half its HP.' },
  repel:    { name: 'Ward Spray', kind: 'repel', steps: 100, price: 400, desc: 'Keeps weaker wild Wildlings away for 100 steps.' },
  rod:      { name: 'Fishing Rod', kind: 'key', desc: 'Face water and use it to fish for Wildlings.' },
  ticket:   { name: 'Ferry Ticket', kind: 'key', desc: 'A ticket for the ferry from Port Seabreeze to Starfall Isle.' },
};

export const BAG_ORDER = ['orb', 'greatorb', 'primeorb', 'potion', 'super', 'hyper', 'remedy', 'revive', 'repel', 'rod', 'ticket'];

export const BADGES = [
  { id: 'juniper', name: 'Fern Badge', town: 'Fernhollow' },
  { id: 'marlo', name: 'Tide Badge', town: 'Port Seabreeze' },
  { id: 'vesta', name: 'Summit Badge', town: 'Cragtop Peak' },
];
