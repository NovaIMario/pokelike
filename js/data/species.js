// Every Wildling. base = { hp, atk, def, spd }. yield = base experience. catch = base catch chance.
// look drives the procedural art in render/creatures.js.

export const SPECIES = {
  // ---------------- starters ----------------
  cindercub: {
    name: 'Cindercub', types: ['Fire'], base: { hp: 45, atk: 56, def: 42, spd: 60 }, yield: 62, catch: .45, trait: 'kindle',
    learn: [[1, 'scratch'], [1, 'growl'], [5, 'ember'], [9, 'focus'], [12, 'quickjab'], [15, 'cinderspin'], [20, 'flamerush'], [26, 'slash'], [32, 'inferno']],
    evo: [16, 'blazebear'], dex: 'The flame on its tail flickers with its mood. It sleeps curled around it to keep warm.',
    look: { body: '#ef6f3c', belly: '#ffd79a', accent: '#ffb22e', w: .9, h: .82, feats: ['ears', 'flametail'] },
  },
  blazebear: {
    name: 'Blazebear', types: ['Fire'], base: { hp: 75, atk: 86, def: 66, spd: 74 }, yield: 142, catch: .2, trait: 'kindle',
    learn: [[1, 'scratch'], [1, 'growl'], [1, 'ember'], [9, 'focus'], [12, 'quickjab'], [15, 'cinderspin'], [20, 'flamerush'], [24, 'bodyslam'], [29, 'slash'], [36, 'inferno']],
    evo: [34, 'infernox'], dex: 'Its fur is warm enough to dry wet clothes. It guards its friends fiercely.',
    look: { body: '#d9502a', belly: '#ffcf85', accent: '#ffa21e', w: 1.05, h: 1.0, feats: ['ears', 'flametail', 'flamehead'], fangs: true },
  },
  infernox: {
    name: 'Infernox', types: ['Fire', 'Brawl'], base: { hp: 88, atk: 112, def: 80, spd: 90 }, yield: 236, catch: .1, trait: 'kindle',
    learn: [[1, 'ember'], [1, 'cinderspin'], [1, 'flamerush'], [1, 'focus'], [34, 'blazefist'], [38, 'brickfist'], [42, 'inferno'], [48, 'haymaker']],
    dex: 'A blazing mane crowns this proud brawler. Its punches leave scorch marks on stone.',
    look: { body: '#c43a22', belly: '#ffc070', accent: '#ffcf3a', w: 1.12, h: 1.08, feats: ['ears', 'mane', 'flametail', 'fists'], fangs: true, brows: true },
  },
  sproutle: {
    name: 'Sproutle', types: ['Grass'], base: { hp: 50, atk: 50, def: 52, spd: 48 }, yield: 62, catch: .45, trait: 'wildbloom',
    learn: [[1, 'tackle'], [1, 'growl'], [5, 'vinelash'], [9, 'harden'], [12, 'leech'], [15, 'sleepspore'], [20, 'leafblade'], [26, 'deepsap'], [32, 'solarburst']],
    evo: [16, 'thornback'], dex: 'It basks in the sun to grow the sprout on its head. Rain makes it giddy.',
    look: { body: '#6cc36a', belly: '#dcf6b4', accent: '#2f9a3e', w: .95, h: .8, feats: ['leaf'] },
  },
  thornback: {
    name: 'Thornback', types: ['Grass'], base: { hp: 80, atk: 78, def: 82, spd: 62 }, yield: 142, catch: .2, trait: 'wildbloom',
    learn: [[1, 'tackle'], [1, 'growl'], [1, 'vinelash'], [9, 'harden'], [12, 'leech'], [15, 'sleepspore'], [20, 'leafblade'], [24, 'bodyslam'], [28, 'deepsap'], [36, 'solarburst']],
    evo: [34, 'verdolith'], dex: 'Thorns line its back. It rolls into a spiky ball when it feels threatened.',
    look: { body: '#4fa85a', belly: '#d2f0a6', accent: '#2c7a35', w: 1.1, h: .95, feats: ['leaf', 'spikes'] },
  },
  verdolith: {
    name: 'Verdolith', types: ['Grass', 'Rock'], base: { hp: 98, atk: 96, def: 108, spd: 66 }, yield: 236, catch: .1, trait: 'wildbloom',
    learn: [[1, 'vinelash'], [1, 'leafblade'], [1, 'harden'], [1, 'leech'], [34, 'rockslam'], [38, 'ironshell'], [42, 'solarburst'], [46, 'avalanche']],
    dex: 'Moss-covered boulders sit on its back. Small Wildlings nest in the garden that grows there.',
    look: { body: '#3f8a4a', belly: '#c8e6a0', accent: '#8a8276', w: 1.25, h: 1.0, feats: ['rocks', 'leafcrown'], fangs: true, brows: true },
  },
  driplet: {
    name: 'Driplet', types: ['Water'], base: { hp: 48, atk: 50, def: 55, spd: 52 }, yield: 62, catch: .45, trait: 'riptide',
    learn: [[1, 'tackle'], [1, 'growl'], [5, 'bubble'], [9, 'harden'], [12, 'aquajet'], [15, 'frostnip'], [20, 'tidelash'], [26, 'riptide'], [32, 'tidalcrash']],
    evo: [16, 'tidalisk'], dex: 'It blows bubbles when it is happy. Its fin can sense ripples from far away.',
    look: { body: '#4aa3e8', belly: '#d4eeff', accent: '#2a6fb5', w: .9, h: .85, feats: ['fin'], cheeks: '#ff9fb5' },
  },
  tidalisk: {
    name: 'Tidalisk', types: ['Water'], base: { hp: 79, atk: 80, def: 82, spd: 68 }, yield: 142, catch: .2, trait: 'riptide',
    learn: [[1, 'tackle'], [1, 'growl'], [1, 'bubble'], [9, 'harden'], [12, 'aquajet'], [15, 'frostnip'], [20, 'tidelash'], [24, 'bodyslam'], [29, 'riptide'], [36, 'tidalcrash']],
    evo: [34, 'glaciath'], dex: 'It swims against strong currents to train. Its horn cuts through waves.',
    look: { body: '#2f86d0', belly: '#c8e8ff', accent: '#1d5a99', w: 1.05, h: 1.0, feats: ['fin', 'horn', 'tailfin'] },
  },
  glaciath: {
    name: 'Glaciath', types: ['Water', 'Frost'], base: { hp: 95, atk: 98, def: 95, spd: 84 }, yield: 236, catch: .1, trait: 'riptide',
    learn: [[1, 'bubble'], [1, 'tidelash'], [1, 'frostnip'], [1, 'aquajet'], [34, 'icefang'], [38, 'glacialbreath'], [42, 'tidalcrash'], [48, 'whiteout']],
    dex: 'It freezes the sea around it to make rafts of ice for tired travellers.',
    look: { body: '#2a6fb8', belly: '#dff4ff', accent: '#9ee6ff', w: 1.15, h: 1.05, feats: ['crystals', 'sidefins', 'tailfin', 'horn'], brows: true },
  },

  // ---------------- Route 1 ----------------
  nibbly: {
    name: 'Nibbly', types: ['Normal'], base: { hp: 40, atk: 45, def: 38, spd: 56 }, yield: 46, catch: .75, trait: 'adrenaline',
    learn: [[1, 'tackle'], [3, 'growl'], [7, 'quickjab'], [11, 'focus'], [14, 'furyswipes'], [18, 'bodyslam'], [24, 'slash']],
    evo: [12, 'nibblord'], dex: 'It gnaws on anything, even rocks, to keep its teeth from growing too long.',
    look: { body: '#b9936b', belly: '#f0dcc0', accent: '#e8a8a0', w: .8, h: .72, feats: ['ears', 'tail', 'whiskers'] },
  },
  nibblord: {
    name: 'Nibblord', types: ['Normal'], base: { hp: 65, atk: 76, def: 58, spd: 84 }, yield: 120, catch: .35, trait: 'adrenaline',
    learn: [[1, 'tackle'], [1, 'growl'], [7, 'quickjab'], [11, 'focus'], [14, 'furyswipes'], [18, 'shadeclaw'], [22, 'bodyslam'], [28, 'slash'], [34, 'hyperstrike']],
    dex: 'The boss of every field it lives in. It stores food in its huge cheeks.',
    look: { body: '#9c7450', belly: '#ecd2ac', accent: '#e39a90', w: .95, h: .9, feats: ['ears', 'tail', 'tuft', 'whiskers'], fangs: true },
  },
  breezel: {
    name: 'Breezel', types: ['Air', 'Normal'], base: { hp: 42, atk: 48, def: 40, spd: 70 }, yield: 52, catch: .6, trait: 'sharpeyes',
    learn: [[1, 'tackle'], [4, 'gust'], [9, 'quickjab'], [13, 'agility'], [17, 'wingbeat'], [23, 'airslash'], [30, 'skydive']],
    evo: [20, 'galeon'], dex: 'It rides warm breezes for hours without flapping once.',
    look: { body: '#cddcf3', belly: '#ffffff', accent: '#8aa7d6', w: .78, h: .78, feats: ['wings', 'tuft'], beak: '#f2b84b' },
  },
  galeon: {
    name: 'Galeon', types: ['Air', 'Normal'], base: { hp: 70, atk: 78, def: 62, spd: 100 }, yield: 140, catch: .25, trait: 'sharpeyes',
    learn: [[1, 'tackle'], [1, 'gust'], [9, 'quickjab'], [13, 'agility'], [17, 'wingbeat'], [23, 'airslash'], [28, 'perch'], [33, 'skydive'], [40, 'hyperstrike']],
    dex: 'It patrols its territory from high above and dives faster than the eye can follow.',
    look: { body: '#a9c4ef', belly: '#ffffff', accent: '#5f86c9', w: .95, h: .95, feats: ['wings', 'tuft', 'horn'], beak: '#f2a83b', brows: true },
  },
  mosslug: {
    name: 'Mosslug', types: ['Grass'], base: { hp: 58, atk: 44, def: 62, spd: 30 }, yield: 54, catch: .6, trait: 'regrowth',
    learn: [[1, 'tackle'], [1, 'harden'], [5, 'vinelash'], [9, 'leech'], [14, 'sleepspore'], [18, 'leafblade'], [25, 'deepsap']],
    evo: [20, 'mossaur'], dex: 'Moss grows on its back. It moves so slowly that birds sometimes nest on it.',
    look: { body: '#86b45c', belly: '#d9eba8', accent: '#e0d24a', w: 1.1, h: .58, feats: ['antenna'] },
  },
  mossaur: {
    name: 'Mossaur', types: ['Grass'], base: { hp: 92, atk: 72, def: 92, spd: 40 }, yield: 145, catch: .25, trait: 'regrowth',
    learn: [[1, 'tackle'], [1, 'harden'], [5, 'vinelash'], [9, 'leech'], [14, 'sleepspore'], [18, 'leafblade'], [24, 'bodyslam'], [30, 'deepsap'], [36, 'solarburst']],
    dex: 'A walking meadow. Its spikes are soft moss on the outside and hard bark beneath.',
    look: { body: '#5f9a3e', belly: '#cfe6a0', accent: '#e0d24a', w: 1.25, h: .8, feats: ['antenna', 'spikes'], fangs: true },
  },
  sparkit: {
    name: 'Sparkit', types: ['Electric'], base: { hp: 42, atk: 55, def: 40, spd: 78 }, yield: 60, catch: .4, trait: 'staticcoat',
    learn: [[1, 'tackle'], [1, 'growl'], [6, 'spark'], [10, 'staticwave'], [14, 'agility'], [18, 'thunderfang'], [26, 'arcbolt'], [34, 'stormbolt']],
    evo: [22, 'voltdrake'], dex: 'It stores static in its tail by rubbing against tall grass. Touching it tickles.',
    look: { body: '#f5d23c', belly: '#fff4bd', accent: '#4a3a1a', w: .82, h: .8, feats: ['ears', 'bolt'], cheeks: '#ff7a5a' },
  },
  voltdrake: {
    name: 'Voltdrake', types: ['Electric', 'Air'], base: { hp: 70, atk: 85, def: 65, spd: 90 }, yield: 165, catch: .1, trait: 'staticcoat',
    learn: [[1, 'tackle'], [1, 'spark'], [1, 'agility'], [10, 'staticwave'], [18, 'thunderfang'], [22, 'wingbeat'], [28, 'arcbolt'], [34, 'skydive'], [40, 'stormbolt']],
    dex: 'It flies into thunderclouds to recharge. Lightning seems to follow it.',
    look: { body: '#3e5bd6', belly: '#f5d23c', accent: '#f5d23c', w: 1.0, h: .95, feats: ['wings', 'horn', 'bolt'] },
  },
  gloomoth: {
    name: 'Gloomoth', types: ['Shadow', 'Air'], base: { hp: 50, atk: 58, def: 45, spd: 62 }, yield: 64, catch: .45, trait: 'molt',
    learn: [[1, 'tackle'], [1, 'leer'], [5, 'shadeclaw'], [9, 'gust'], [13, 'haunthum'], [17, 'gloombite'], [22, 'nightterror']],
    evo: [22, 'duskwing'], dex: 'It flutters around lamps at night. Its glowing eyes scare off bigger hunters.',
    look: { body: '#5a4a7a', belly: '#8d7bb5', accent: '#b89cff', w: .8, h: .8, feats: ['wings', 'antenna'], glow: '#ffe86b' },
  },
  duskwing: {
    name: 'Duskwing', types: ['Shadow', 'Air'], base: { hp: 72, atk: 88, def: 65, spd: 90 }, yield: 150, catch: .25, trait: 'molt',
    learn: [[1, 'tackle'], [1, 'leer'], [5, 'shadeclaw'], [9, 'gust'], [13, 'haunthum'], [17, 'gloombite'], [22, 'nightterror'], [28, 'airslash'], [34, 'dreadpulse']],
    dex: 'The scales on its wings scatter moonlight into eerie patterns that lull foes to sleep.',
    look: { body: '#3a2a5a', belly: '#6a5a95', accent: '#9a6aff', w: 1.0, h: .95, feats: ['wings', 'antenna', 'horn'], glow: '#ff5a8a' },
  },

  // ---------------- mountains and caves ----------------
  pebblor: {
    name: 'Pebblor', types: ['Rock'], base: { hp: 55, atk: 60, def: 80, spd: 25 }, yield: 64, catch: .5, trait: 'bedrock',
    learn: [[1, 'tackle'], [1, 'harden'], [6, 'pebble'], [11, 'rockslam'], [16, 'ironshell'], [22, 'quake'], [30, 'avalanche']],
    evo: [22, 'craggon'], dex: 'It sleeps buried in gravel with only its spikes poking out. Hikers trip over it.',
    look: { body: '#9a8f7a', belly: '#c9bfa8', accent: '#6d6352', w: 1.0, h: .78, feats: ['spikes'] },
  },
  craggon: {
    name: 'Craggon', types: ['Rock'], base: { hp: 82, atk: 88, def: 95, spd: 45 }, yield: 170, catch: .1, trait: 'bedrock',
    learn: [[1, 'tackle'], [1, 'harden'], [1, 'pebble'], [11, 'rockslam'], [16, 'ironshell'], [22, 'quake'], [28, 'headcharge'], [34, 'avalanche']],
    dex: 'Its body is as hard as granite. A landslide barely leaves a scratch on it.',
    look: { body: '#7d6f5a', belly: '#bfb196', accent: '#54493a', w: 1.15, h: 1.0, feats: ['horn', 'spikes', 'tailfin'], fangs: true, brows: true },
  },
  shellop: {
    name: 'Shellop', types: ['Water', 'Rock'], base: { hp: 60, atk: 70, def: 95, spd: 42 }, yield: 110, catch: .45, trait: 'thickfur',
    learn: [[1, 'tackle'], [1, 'harden'], [5, 'bubble'], [10, 'pebble'], [15, 'tidelash'], [20, 'rockslam'], [27, 'ironshell'], [33, 'riptide'], [40, 'tidalcrash']],
    dex: 'It hides in its spiral shell at the first sign of trouble. Old shells wash up on every beach.',
    look: { body: '#6ab0c8', belly: '#e8f6fa', accent: '#e88a6a', w: 1.0, h: .75, feats: ['shell'], cheeks: '#ff9fb5' },
  },
  cinderwisp: {
    name: 'Cinderwisp', types: ['Fire', 'Air'], base: { hp: 55, atk: 74, def: 48, spd: 90 }, yield: 120, catch: .35, trait: 'heatsink',
    learn: [[1, 'tackle'], [1, 'ember'], [8, 'agility'], [14, 'cinderspin'], [20, 'wingbeat'], [26, 'flamerush'], [32, 'airslash'], [38, 'inferno']],
    dex: 'Born from embers that drift up from volcanic vents. It feeds on heat.',
    look: { body: '#ffb04a', belly: '#fff0c0', accent: '#ff6a3a', w: .72, h: .72, feats: ['wings', 'flamehead'] },
  },
  emberat: {
    name: 'Emberat', types: ['Fire'], base: { hp: 45, atk: 62, def: 40, spd: 68 }, yield: 60, catch: .5, trait: 'grit',
    learn: [[1, 'scratch'], [1, 'ember'], [6, 'quickjab'], [11, 'cinderspin'], [16, 'focus'], [21, 'flamerush'], [26, 'rockslam']],
    evo: [26, 'magmaul'], dex: 'It lives near hot springs and eats charcoal. Its tail glows like a coal.',
    look: { body: '#c2553a', belly: '#ffd2a0', accent: '#ffcf3a', w: .78, h: .7, feats: ['ears', 'tail', 'spots', 'whiskers'] },
  },
  magmaul: {
    name: 'Magmaul', types: ['Fire', 'Rock'], base: { hp: 85, atk: 98, def: 90, spd: 55 }, yield: 168, catch: .2, trait: 'grit',
    learn: [[1, 'scratch'], [1, 'ember'], [1, 'quickjab'], [11, 'cinderspin'], [16, 'focus'], [21, 'flamerush'], [26, 'rockslam'], [32, 'blazefist'], [38, 'quake'], [44, 'inferno']],
    dex: 'Molten rock flows in the cracks of its hide. It takes baths in lava.',
    look: { body: '#5a4038', belly: '#a07a60', accent: '#ff7a2a', w: 1.15, h: .95, feats: ['rocks', 'lava'], fangs: true, glow: '#ffcf3a', brows: true },
  },
  crystlet: {
    name: 'Crystlet', types: ['Rock', 'Frost'], base: { hp: 50, atk: 50, def: 75, spd: 35 }, yield: 62, catch: .45, trait: 'bedrock',
    learn: [[1, 'tackle'], [1, 'harden'], [6, 'frostnip'], [11, 'pebble'], [16, 'ironshell'], [21, 'icefang'], [26, 'rockslam']],
    evo: [30, 'crystalor'], dex: 'Ice crystals grow on its back in the cold. It hums when they chime together.',
    look: { body: '#8fb4c8', belly: '#e6f4fa', accent: '#bdf0ff', w: .85, h: .75, feats: ['crystals'] },
  },
  crystalor: {
    name: 'Crystalor', types: ['Rock', 'Frost'], base: { hp: 80, atk: 88, def: 115, spd: 45 }, yield: 172, catch: .15, trait: 'bedrock',
    learn: [[1, 'tackle'], [1, 'harden'], [1, 'frostnip'], [11, 'pebble'], [16, 'ironshell'], [21, 'icefang'], [26, 'rockslam'], [30, 'glacialbreath'], [36, 'avalanche'], [42, 'whiteout']],
    dex: 'A living glacier. The crystals on its back focus sunlight into blinding beams.',
    look: { body: '#6f98b0', belly: '#d8eef8', accent: '#c8f6ff', w: 1.2, h: 1.0, feats: ['crystals', 'horn', 'icicles'], brows: true },
  },
  echobat: {
    name: 'Echobat', types: ['Air', 'Shadow'], base: { hp: 45, atk: 52, def: 40, spd: 74 }, yield: 56, catch: .55, trait: 'lucky',
    learn: [[1, 'gust'], [1, 'leer'], [5, 'gloombite'], [10, 'quickjab'], [15, 'haunthum'], [20, 'wingbeat'], [26, 'airslash']],
    evo: [24, 'vesperwing'], dex: 'It finds its way through pitch-dark caves by clicking and listening for the echo.',
    look: { body: '#6a5aa0', belly: '#b8a8e0', accent: '#3a2a6a', w: .7, h: .7, feats: ['batears', 'wings'], fangs: true },
  },
  vesperwing: {
    name: 'Vesperwing', types: ['Air', 'Shadow'], base: { hp: 72, atk: 84, def: 62, spd: 104 }, yield: 160, catch: .2, trait: 'lucky',
    learn: [[1, 'gust'], [1, 'leer'], [5, 'gloombite'], [10, 'quickjab'], [15, 'haunthum'], [20, 'wingbeat'], [26, 'airslash'], [32, 'nightterror'], [38, 'skydive']],
    dex: 'It hunts at dusk, gliding silently over lakes. Its cry can shatter glass.',
    look: { body: '#4a3a88', belly: '#a090d8', accent: '#24184a', w: .95, h: .9, feats: ['batears', 'wings', 'tuft'], fangs: true, glow: '#ff6a9a' },
  },
  frostkit: {
    name: 'Frostkit', types: ['Frost'], base: { hp: 45, atk: 56, def: 45, spd: 66 }, yield: 60, catch: .45, trait: 'thickfur',
    learn: [[1, 'scratch'], [1, 'growl'], [5, 'frostnip'], [10, 'quickjab'], [14, 'hailshard'], [18, 'icefang'], [24, 'frostarmor'], [30, 'glacialbreath']],
    evo: [26, 'glacilynx'], dex: 'It plays in fresh snow and leaves tiny frosty paw prints wherever it goes.',
    look: { body: '#e8f4fb', belly: '#ffffff', accent: '#7fc8e8', w: .8, h: .78, feats: ['ears', 'tail', 'whiskers', 'icicles'], cheeks: '#bfe6ff' },
  },
  glacilynx: {
    name: 'Glacilynx', types: ['Frost'], base: { hp: 75, atk: 94, def: 70, spd: 98 }, yield: 165, catch: .2, trait: 'thickfur',
    learn: [[1, 'scratch'], [1, 'growl'], [1, 'frostnip'], [10, 'quickjab'], [14, 'hailshard'], [18, 'icefang'], [24, 'frostarmor'], [26, 'slash'], [32, 'glacialbreath'], [40, 'whiteout']],
    dex: 'It stalks across glaciers without a sound. Its breath freezes the air into needles.',
    look: { body: '#d6ecf8', belly: '#ffffff', accent: '#4aa8d8', w: 1.0, h: .95, feats: ['ears', 'mane', 'stripes', 'tail', 'whiskers'], fangs: true, brows: true },
  },
  scrapkit: {
    name: 'Scrapkit', types: ['Brawl'], base: { hp: 50, atk: 68, def: 45, spd: 52 }, yield: 60, catch: .45, trait: 'grit',
    learn: [[1, 'scratch'], [1, 'leer'], [5, 'shinkick'], [10, 'focus'], [15, 'chop'], [20, 'pumpup'], [26, 'brickfist']],
    evo: [28, 'pummelox'], dex: 'It trains by punching tree trunks all day. It ties a vine around its head to look tough.',
    look: { body: '#d8a070', belly: '#f6e0c0', accent: '#d83a3a', w: .82, h: .82, feats: ['ears', 'wrap', 'fists'] },
  },
  pummelox: {
    name: 'Pummelox', types: ['Brawl'], base: { hp: 90, atk: 112, def: 78, spd: 62 }, yield: 175, catch: .15, trait: 'grit',
    learn: [[1, 'scratch'], [1, 'leer'], [1, 'shinkick'], [10, 'focus'], [15, 'chop'], [20, 'pumpup'], [26, 'brickfist'], [34, 'headcharge'], [40, 'haymaker']],
    dex: 'Its fists are as big as its head. It never backs down from a fair fight.',
    look: { body: '#b8784a', belly: '#f0d0a8', accent: '#d83a3a', w: 1.15, h: 1.05, feats: ['wrap', 'fists', 'mane'], fangs: true, brows: true },
  },
  dunelet: {
    name: 'Dunelet', types: ['Rock'], base: { hp: 50, atk: 60, def: 62, spd: 40 }, yield: 58, catch: .5, trait: 'menace',
    learn: [[1, 'scratch'], [1, 'leer'], [6, 'pebble'], [11, 'quickjab'], [16, 'rockslam'], [22, 'slash'], [26, 'brickfist']],
    evo: [26, 'sandmaw'], dex: 'It hides under the sand with only its eyes showing and ambushes passing crabs.',
    look: { body: '#e0c080', belly: '#f8ecc8', accent: '#a07a40', w: .95, h: .72, feats: ['ears', 'stripes'] },
  },
  sandmaw: {
    name: 'Sandmaw', types: ['Rock', 'Brawl'], base: { hp: 85, atk: 102, def: 88, spd: 55 }, yield: 168, catch: .2, trait: 'menace',
    learn: [[1, 'scratch'], [1, 'leer'], [1, 'pebble'], [11, 'quickjab'], [16, 'rockslam'], [22, 'slash'], [26, 'brickfist'], [32, 'quake'], [38, 'avalanche'], [44, 'haymaker']],
    dex: 'It digs huge pits in the dunes. Its horns can split boulders in two.',
    look: { body: '#c8a060', belly: '#f0dcb0', accent: '#7a5a30', w: 1.2, h: .95, feats: ['horns2', 'rocks', 'stripes'], fangs: true, brows: true },
  },

  // ---------------- forest ----------------
  sludgeling: {
    name: 'Sludgeling', types: ['Toxic'], base: { hp: 55, atk: 48, def: 50, spd: 35 }, yield: 56, catch: .55, trait: 'spines',
    learn: [[1, 'tackle'], [1, 'toxicsting'], [6, 'corrode'], [11, 'toxincloud'], [16, 'sludge'], [24, 'venomburst']],
    evo: [24, 'toxitoad'], dex: 'It oozes through the forest floor, dissolving fallen leaves. It smells faintly of grapes.',
    look: { body: '#9a5ac8', belly: '#c8a0e8', accent: '#d8f04a', w: 1.15, h: .62, feats: ['drips', 'spots'], shape: 'flat' },
  },
  toxitoad: {
    name: 'Toxitoad', types: ['Toxic', 'Water'], base: { hp: 90, atk: 80, def: 78, spd: 55 }, yield: 160, catch: .2, trait: 'spines',
    learn: [[1, 'tackle'], [1, 'toxicsting'], [6, 'corrode'], [11, 'toxincloud'], [16, 'sludge'], [24, 'tidelash'], [30, 'venomburst'], [36, 'riptide']],
    dex: 'The bright spots on its skin warn others to stay away. It croaks loudly before rain.',
    look: { body: '#6a3aa8', belly: '#e0f070', accent: '#e8ff5a', w: 1.2, h: .85, feats: ['spots', 'drips'], cheeks: '#ff8ad8', fangs: true },
  },
  stingerling: {
    name: 'Stingerling', types: ['Toxic', 'Grass'], base: { hp: 40, atk: 54, def: 40, spd: 58 }, yield: 54, catch: .6, trait: 'lucky',
    learn: [[1, 'tackle'], [1, 'toxicsting'], [7, 'vinelash'], [12, 'quickjab'], [16, 'sludge'], [20, 'leafblade']],
    evo: [18, 'stingara'], dex: 'It hangs from branches by its tail and drops onto prey. Its sting causes a mild itch.',
    look: { body: '#c8d84a', belly: '#f4f8c0', accent: '#5a3a1a', w: .85, h: .68, feats: ['antenna', 'stinger', 'stripes'] },
  },
  stingara: {
    name: 'Stingara', types: ['Toxic', 'Air'], base: { hp: 65, atk: 85, def: 55, spd: 95 }, yield: 150, catch: .25, trait: 'lucky',
    learn: [[1, 'toxicsting'], [1, 'gust'], [1, 'quickjab'], [18, 'wingbeat'], [22, 'sludge'], [28, 'airslash'], [34, 'venomburst']],
    dex: 'Its buzzing wings can be heard a mile away. Swarms of them guard the oldest trees.',
    look: { body: '#e8c83a', belly: '#fff2a0', accent: '#2a2a2a', w: .9, h: .85, feats: ['wings', 'stinger', 'stripes', 'antenna'], glow: '#ff5a3a' },
  },
  lumisprite: {
    name: 'Lumisprite', types: ['Mystic'], base: { hp: 45, atk: 52, def: 45, spd: 62 }, yield: 64, catch: .35, trait: 'wakeful',
    learn: [[1, 'tackle'], [1, 'growl'], [6, 'starshard'], [11, 'trance'], [16, 'mindpulse'], [21, 'clearmind'], [28, 'lunarmend'], [34, 'astralbeam']],
    evo: [24, 'astralyn'], dex: 'It glows softly at night. Travellers lost in the woods follow its light home.',
    look: { body: '#f4c8f0', belly: '#fff0fb', accent: '#9a7aff', w: .75, h: .78, feats: ['gem', 'sparkles', 'antenna'], cheeks: '#ff9fd0' },
  },
  astralyn: {
    name: 'Astralyn', types: ['Mystic'], base: { hp: 75, atk: 88, def: 70, spd: 92 }, yield: 170, catch: .15, trait: 'wakeful',
    learn: [[1, 'tackle'], [1, 'growl'], [1, 'starshard'], [11, 'trance'], [16, 'mindpulse'], [21, 'clearmind'], [28, 'lunarmend'], [36, 'astralbeam']],
    dex: 'It reads the stars to tell the future. Some say it can see a week ahead.',
    look: { body: '#d8a8f0', belly: '#fbeaff', accent: '#6a4aff', w: .9, h: .98, feats: ['gem', 'halo', 'sparkles', 'ears'] },
  },
  wispurr: {
    name: 'Wispurr', types: ['Shadow'], base: { hp: 58, atk: 74, def: 52, spd: 84 }, yield: 120, catch: .3, trait: 'sharpeyes',
    learn: [[1, 'scratch'], [1, 'leer'], [6, 'shadeclaw'], [12, 'quickjab'], [18, 'haunthum'], [24, 'gloombite'], [30, 'slash'], [36, 'nightterror'], [42, 'dreadpulse']],
    dex: 'A ghostly cat that slips through walls. It purrs to lure people deeper into the woods.',
    look: { body: '#4a4a6a', belly: '#8a8ab0', accent: '#8affd8', w: .82, h: .82, feats: ['ears', 'whiskers', 'wisp'], glow: '#8affd8' },
  },

  // ---------------- sea ----------------
  finnow: {
    name: 'Finnow', types: ['Water'], base: { hp: 30, atk: 20, def: 45, spd: 60 }, yield: 30, catch: .9, trait: 'adrenaline',
    learn: [[1, 'tackle'], [10, 'bubble'], [15, 'aquajet']],
    evo: [20, 'serpentide'], dex: 'A feeble little fish that flops about. Few believe what it grows into.',
    look: { body: '#f08a4a', belly: '#ffe0c0', accent: '#ffd23a', w: .85, h: .6, feats: ['sidefins'], shape: 'fish' },
  },
  serpentide: {
    name: 'Serpentide', types: ['Water', 'Shadow'], base: { hp: 95, atk: 110, def: 80, spd: 82 }, yield: 200, catch: .1, trait: 'menace',
    learn: [[1, 'tackle'], [1, 'bubble'], [1, 'aquajet'], [20, 'gloombite'], [24, 'riptide'], [30, 'dreadpulse'], [38, 'tidalcrash'], [44, 'hyperstrike']],
    dex: 'Sailors tell of a sea serpent that rises in storms. Its roar flattens waves.',
    look: { body: '#2a5a9a', belly: '#e8d8a0', accent: '#d83a5a', w: 1.2, h: 1.0, feats: ['sidefins', 'horn', 'spikes'], shape: 'serpent', fangs: true, brows: true },
  },
  coralite: {
    name: 'Coralite', types: ['Water', 'Mystic'], base: { hp: 70, atk: 62, def: 90, spd: 48 }, yield: 120, catch: .3, trait: 'sponge',
    learn: [[1, 'tackle'], [1, 'harden'], [6, 'bubble'], [12, 'starshard'], [18, 'tidelash'], [24, 'mindpulse'], [30, 'lunarmend'], [36, 'riptide'], [42, 'astralbeam']],
    dex: 'Coral branches grow from its head. Broken branches regrow within a day.',
    look: { body: '#ff9ab0', belly: '#ffe8ee', accent: '#ff5a7a', w: .9, h: .8, feats: ['coral', 'gem'], cheeks: '#ffffff' },
  },

  // ---------------- Proving Ridge ----------------
  grumbull: {
    name: 'Grumbull', types: ['Normal', 'Brawl'], base: { hp: 95, atk: 100, def: 85, spd: 60 }, yield: 180, catch: .2, trait: 'menace',
    learn: [[1, 'tackle'], [1, 'leer'], [8, 'quickjab'], [14, 'focus'], [20, 'brickfist'], [26, 'bodyslam'], [32, 'headcharge'], [40, 'haymaker']],
    dex: 'It charges at anything red. Herds of them stampede through mountain passes.',
    look: { body: '#7a5a48', belly: '#c8a890', accent: '#f0e8d0', w: 1.2, h: .95, feats: ['horns2', 'mane'], fangs: true, brows: true },
  },

  // ---------------- legendary ----------------
  aetherion: {
    name: 'Aetherion', types: ['Air', 'Mystic'], base: { hp: 106, atk: 112, def: 100, spd: 115 }, yield: 300, catch: .05, trait: 'prismveil', legendary: true,
    learn: [[1, 'skyrend'], [1, 'astralbeam'], [1, 'nightterror'], [1, 'hyperstrike'], [50, 'lunarmend']],
    dex: 'Legends say it carried the first dawn across the sky. It appears only to true Champions.',
    look: { body: '#f4f0ff', belly: '#ffe9a8', accent: '#ffd23a', w: 1.05, h: 1.0, feats: ['wings', 'horn', 'tuft', 'tailfin', 'halo'], glow: '#5ae8ff' },
  },
  nocturna: {
    name: 'Nocturna', types: ['Shadow', 'Mystic'], base: { hp: 110, atk: 115, def: 95, spd: 110 }, yield: 300, catch: .05, trait: 'menace', legendary: true,
    learn: [[1, 'eclipse'], [1, 'astralbeam'], [1, 'trance'], [1, 'dreadpulse'], [55, 'lunarmend']],
    dex: 'It swallowed the moon once, the stories say, and gave it back only when the stars begged.',
    look: { body: '#24204a', belly: '#4a4488', accent: '#c8b8ff', w: 1.1, h: 1.05, feats: ['wings', 'moon', 'gem', 'wisp', 'sparkles'], glow: '#ffe66a' },
  },
};

export const STARTERS = ['cindercub', 'sproutle', 'driplet'];
// the rival picks the starter that beats yours
export const RIVAL_PICK = { cindercub: 'driplet', sproutle: 'cindercub', driplet: 'sproutle' };
export const SPECIES_ORDER = Object.keys(SPECIES);
