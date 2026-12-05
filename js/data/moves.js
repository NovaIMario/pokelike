// Every move. pow 0 = a status move. acc null = never misses.
// Optional effects:
//   status/chance  inflict brn | psn | par | slp | frz (chance in %, 100 if omitted)
//   self           stat changes to the user, e.g. [['atk', 1]]
//   foe/statChance stat changes to the target (chance in %, 100 if omitted)
//   drain recoil   fraction of damage dealt healed / taken
//   heal           fraction of max HP restored (status moves)
//   flinch         % chance the target loses its turn (only if the user moved first)
//   hits           [min, max] strikes
//   crit           high critical-hit ratio
//   pri            priority bracket (+1 goes first)
//   rest           fully heals, then sleeps for two turns

export const MOVES = {
  // ---------- Normal ----------
  tackle:      { name: 'Tackle', type: 'Normal', pow: 40, acc: 100, pp: 35, desc: 'A full-body charge.' },
  scratch:     { name: 'Scratch', type: 'Normal', pow: 40, acc: 100, pp: 35, desc: 'Rakes the foe with sharp claws.' },
  quickjab:    { name: 'Quick Jab', type: 'Normal', pow: 40, acc: 100, pp: 30, pri: 1, desc: 'Always strikes first.' },
  furyswipes:  { name: 'Flurry', type: 'Normal', pow: 18, acc: 90, pp: 20, hits: [2, 5], desc: 'Strikes two to five times.' },
  slash:       { name: 'Slash', type: 'Normal', pow: 70, acc: 100, pp: 20, crit: true, desc: 'High critical-hit ratio.' },
  bodyslam:    { name: 'Belly Flop', type: 'Normal', pow: 80, acc: 95, pp: 15, status: 'par', chance: 30, desc: 'May paralyse (30%).' },
  headcharge:  { name: 'Head Charge', type: 'Normal', pow: 110, acc: 95, pp: 15, recoil: 1 / 3, desc: 'Takes a third of the damage back as recoil.' },
  hyperstrike: { name: 'Hyper Strike', type: 'Normal', pow: 100, acc: 85, pp: 5, desc: 'A crushing all-out blow.' },
  growl:       { name: 'Growl', type: 'Normal', pow: 0, acc: 100, pp: 40, foe: [['atk', -1]], desc: "Lowers the foe's Attack." },
  leer:        { name: 'Stare Down', type: 'Normal', pow: 0, acc: 100, pp: 30, foe: [['def', -1]], desc: "Lowers the foe's Defense." },
  harden:      { name: 'Brace', type: 'Normal', pow: 0, acc: null, pp: 30, self: [['def', 1]], desc: 'Raises Defense.' },
  focus:       { name: 'Focus', type: 'Normal', pow: 0, acc: null, pp: 30, self: [['atk', 1]], desc: 'Raises Attack.' },
  lullaby:     { name: 'Lullaby', type: 'Normal', pow: 0, acc: 55, pp: 15, status: 'slp', desc: 'Sings the foe to sleep.' },
  mend:        { name: 'Mend', type: 'Normal', pow: 0, acc: null, pp: 10, heal: .5, desc: 'Restores half of max HP.' },
  rest:        { name: 'Doze', type: 'Normal', pow: 0, acc: null, pp: 10, rest: true, desc: 'Heals fully and cures status, then sleeps for two turns.' },

  // ---------- Fire ----------
  ember:       { name: 'Ember', type: 'Fire', pow: 40, acc: 100, pp: 25, status: 'brn', chance: 10, desc: 'May burn (10%).' },
  cinderspin:  { name: 'Cinder Spin', type: 'Fire', pow: 60, acc: 100, pp: 25, status: 'brn', chance: 10, desc: 'May burn (10%).' },
  flamerush:   { name: 'Flame Rush', type: 'Fire', pow: 75, acc: 100, pp: 15, status: 'brn', chance: 10, desc: 'May burn (10%).' },
  blazefist:   { name: 'Blaze Fist', type: 'Fire', pow: 85, acc: 100, pp: 10, status: 'brn', chance: 10, desc: 'A burning punch. May burn (10%).' },
  inferno:     { name: 'Firestorm', type: 'Fire', pow: 100, acc: 85, pp: 5, status: 'brn', chance: 20, desc: 'May burn (20%).' },
  scorchhaze:  { name: 'Scorch Haze', type: 'Fire', pow: 0, acc: 85, pp: 15, status: 'brn', desc: 'Burns the foe.' },

  // ---------- Water ----------
  bubble:      { name: 'Bubble', type: 'Water', pow: 40, acc: 100, pp: 30, foe: [['spd', -1]], statChance: 10, desc: 'May lower Speed (10%).' },
  aquajet:     { name: 'Splash Dart', type: 'Water', pow: 40, acc: 100, pp: 20, pri: 1, desc: 'Always strikes first.' },
  tidelash:    { name: 'Tide Lash', type: 'Water', pow: 65, acc: 100, pp: 20, desc: 'Whips the foe with a wave.' },
  riptide:     { name: 'Undertow', type: 'Water', pow: 85, acc: 100, pp: 10, foe: [['spd', -1]], statChance: 20, desc: 'May lower Speed (20%).' },
  tidalcrash:  { name: 'Tidal Crash', type: 'Water', pow: 100, acc: 85, pp: 5, desc: 'A wall of water.' },
  mistveil:    { name: 'Mist Veil', type: 'Water', pow: 0, acc: null, pp: 20, self: [['def', 2]], desc: 'Sharply raises Defense.' },

  // ---------- Grass ----------
  vinelash:    { name: 'Vine Lash', type: 'Grass', pow: 40, acc: 100, pp: 25, desc: 'Strikes with a whip-like vine.' },
  leech:       { name: 'Sap Sip', type: 'Grass', pow: 40, acc: 100, pp: 20, drain: .5, desc: 'Heals by half the damage dealt.' },
  leafblade:   { name: 'Leaf Edge', type: 'Grass', pow: 70, acc: 100, pp: 15, crit: true, desc: 'High critical-hit ratio.' },
  deepsap:     { name: 'Deep Sap', type: 'Grass', pow: 75, acc: 100, pp: 10, drain: .5, desc: 'Heals by half the damage dealt.' },
  solarburst:  { name: 'Solar Burst', type: 'Grass', pow: 100, acc: 85, pp: 5, desc: 'Gathers sunlight into a blast.' },
  sleepspore:  { name: 'Drowse Pollen', type: 'Grass', pow: 0, acc: 75, pp: 15, status: 'slp', desc: 'Puts the foe to sleep.' },
  bloommend:   { name: 'Bloom', type: 'Grass', pow: 0, acc: null, pp: 10, heal: .5, desc: 'Restores half of max HP.' },

  // ---------- Electric ----------
  spark:       { name: 'Spark', type: 'Electric', pow: 40, acc: 100, pp: 30, status: 'par', chance: 10, desc: 'May paralyse (10%).' },
  thunderfang: { name: 'Volt Fang', type: 'Electric', pow: 65, acc: 95, pp: 15, status: 'par', chance: 10, flinch: 10, desc: 'May paralyse or make the foe flinch.' },
  arcbolt:     { name: 'Arc Bolt', type: 'Electric', pow: 85, acc: 100, pp: 10, status: 'par', chance: 10, desc: 'May paralyse (10%).' },
  stormbolt:   { name: 'Storm Bolt', type: 'Electric', pow: 100, acc: 80, pp: 5, status: 'par', chance: 30, desc: 'May paralyse (30%).' },
  voltrush:    { name: 'Volt Rush', type: 'Electric', pow: 110, acc: 100, pp: 15, recoil: 1 / 3, desc: 'Takes a third of the damage back as recoil.' },
  staticwave:  { name: 'Static Field', type: 'Electric', pow: 0, acc: 90, pp: 20, status: 'par', desc: 'Paralyses the foe.' },
  overcharge:  { name: 'Overcharge', type: 'Electric', pow: 0, acc: null, pp: 20, self: [['atk', 2]], desc: 'Sharply raises Attack.' },

  // ---------- Rock ----------
  pebble:      { name: 'Pebble Toss', type: 'Rock', pow: 40, acc: 100, pp: 30, desc: 'Flings small stones.' },
  rockslam:    { name: 'Rock Slam', type: 'Rock', pow: 70, acc: 90, pp: 15, flinch: 30, desc: 'May make the foe flinch (30%).' },
  quake:       { name: 'Tremor', type: 'Rock', pow: 85, acc: 100, pp: 10, desc: 'Shakes the ground.' },
  avalanche:   { name: 'Landslide', type: 'Rock', pow: 100, acc: 85, pp: 5, desc: 'Buries the foe in rubble.' },
  ironshell:   { name: 'Stone Skin', type: 'Rock', pow: 0, acc: null, pp: 20, self: [['def', 2]], desc: 'Sharply raises Defense.' },

  // ---------- Air ----------
  gust:        { name: 'Gust', type: 'Air', pow: 40, acc: 100, pp: 35, desc: 'Whips up a strong wind.' },
  wingbeat:    { name: 'Wing Beat', type: 'Air', pow: 60, acc: 100, pp: 25, desc: 'Strikes with both wings.' },
  airslash:    { name: 'Air Blade', type: 'Air', pow: 75, acc: 95, pp: 15, flinch: 30, desc: 'May make the foe flinch (30%).' },
  skydive:     { name: 'Sky Dive', type: 'Air', pow: 85, acc: 95, pp: 10, desc: 'Dives from high above.' },
  agility:     { name: 'Fleetfoot', type: 'Air', pow: 0, acc: null, pp: 30, self: [['spd', 2]], desc: 'Sharply raises Speed.' },
  perch:       { name: 'Perch', type: 'Air', pow: 0, acc: null, pp: 10, heal: .5, desc: 'Restores half of max HP.' },
  skyrend:     { name: 'Sky Rend', type: 'Air', pow: 110, acc: 90, pp: 5, crit: true, desc: 'Tears the sky open. High critical-hit ratio.' },

  // ---------- Shadow ----------
  shadeclaw:   { name: 'Shade Claw', type: 'Shadow', pow: 45, acc: 100, pp: 25, crit: true, desc: 'High critical-hit ratio.' },
  gloombite:   { name: 'Gloom Bite', type: 'Shadow', pow: 60, acc: 100, pp: 25, flinch: 30, desc: 'May make the foe flinch (30%).' },
  nightterror: { name: 'Night Terror', type: 'Shadow', pow: 80, acc: 90, pp: 10, flinch: 20, desc: 'May make the foe flinch (20%).' },
  dreadpulse:  { name: 'Dread Pulse', type: 'Shadow', pow: 90, acc: 100, pp: 10, foe: [['atk', -1]], statChance: 20, desc: "May lower the foe's Attack (20%)." },
  haunthum:    { name: 'Haunting Hum', type: 'Shadow', pow: 0, acc: 65, pp: 15, status: 'slp', desc: 'Lulls the foe into a nightmare sleep.' },
  eclipse:     { name: 'Eclipse', type: 'Shadow', pow: 110, acc: 90, pp: 5, foe: [['def', -1]], statChance: 30, desc: "Blots out the light. May lower Defense (30%)." },

  // ---------- Frost ----------
  frostnip:    { name: 'Frost Nip', type: 'Frost', pow: 40, acc: 100, pp: 25, status: 'frz', chance: 10, desc: 'May freeze (10%).' },
  hailshard:   { name: 'Hail Shard', type: 'Frost', pow: 40, acc: 100, pp: 30, pri: 1, desc: 'Always strikes first.' },
  icefang:     { name: 'Rime Fang', type: 'Frost', pow: 65, acc: 95, pp: 15, status: 'frz', chance: 10, flinch: 10, desc: 'May freeze or make the foe flinch.' },
  glacialbreath: { name: 'Glacial Breath', type: 'Frost', pow: 85, acc: 100, pp: 10, status: 'frz', chance: 10, desc: 'May freeze (10%).' },
  whiteout:    { name: 'Whiteout', type: 'Frost', pow: 100, acc: 75, pp: 5, status: 'frz', chance: 15, desc: 'May freeze (15%).' },
  frostarmor:  { name: 'Frost Armor', type: 'Frost', pow: 0, acc: null, pp: 20, self: [['def', 1], ['atk', 1]], desc: 'Raises Attack and Defense.' },

  // ---------- Toxic ----------
  toxicsting:  { name: 'Venom Sting', type: 'Toxic', pow: 35, acc: 100, pp: 35, status: 'psn', chance: 30, desc: 'May poison (30%).' },
  corrode:     { name: 'Corrode', type: 'Toxic', pow: 40, acc: 100, pp: 30, foe: [['def', -1]], statChance: 30, desc: "May lower the foe's Defense (30%)." },
  sludge:      { name: 'Mire Splash', type: 'Toxic', pow: 65, acc: 100, pp: 20, status: 'psn', chance: 30, desc: 'May poison (30%).' },
  venomburst:  { name: 'Venom Burst', type: 'Toxic', pow: 90, acc: 100, pp: 10, status: 'psn', chance: 30, desc: 'May poison (30%).' },
  toxincloud:  { name: 'Toxin Cloud', type: 'Toxic', pow: 0, acc: 90, pp: 20, status: 'psn', desc: 'Poisons the foe.' },

  // ---------- Brawl ----------
  shinkick:    { name: 'Shin Kick', type: 'Brawl', pow: 40, acc: 100, pp: 30, desc: 'A low, quick kick.' },
  chop:        { name: 'Knife Hand', type: 'Brawl', pow: 55, acc: 100, pp: 25, crit: true, desc: 'High critical-hit ratio.' },
  brickfist:   { name: 'Brick Fist', type: 'Brawl', pow: 75, acc: 100, pp: 15, desc: 'A solid punch.' },
  haymaker:    { name: 'Haymaker', type: 'Brawl', pow: 120, acc: 100, pp: 5, self: [['def', -1]], desc: "All-out swing that lowers the user's Defense." },
  pumpup:      { name: 'Pump Up', type: 'Brawl', pow: 0, acc: null, pp: 20, self: [['atk', 1], ['def', 1]], desc: 'Raises Attack and Defense.' },

  // ---------- Mystic ----------
  starshard:   { name: 'Star Shard', type: 'Mystic', pow: 45, acc: null, pp: 20, desc: 'Never misses.' },
  mindpulse:   { name: 'Mind Pulse', type: 'Mystic', pow: 65, acc: 100, pp: 20, foe: [['spd', -1]], statChance: 10, desc: 'May lower Speed (10%).' },
  astralbeam:  { name: 'Astral Beam', type: 'Mystic', pow: 95, acc: 90, pp: 10, desc: 'A beam of starlight.' },
  trance:      { name: 'Trance', type: 'Mystic', pow: 0, acc: 60, pp: 20, status: 'slp', desc: 'Hypnotises the foe to sleep.' },
  clearmind:   { name: 'Clear Mind', type: 'Mystic', pow: 0, acc: null, pp: 20, self: [['atk', 1], ['spd', 1]], desc: 'Raises Attack and Speed.' },
  lunarmend:   { name: 'Lunar Mend', type: 'Mystic', pow: 0, acc: null, pp: 10, heal: .5, desc: 'Restores half of max HP.' },

  // used automatically when every move is out of PP
  struggle:    { name: 'Struggle', type: 'Normal', pow: 50, acc: null, pp: 1, recoil: 1 / 4, typeless: true, desc: 'Used only when out of PP.' },
};
