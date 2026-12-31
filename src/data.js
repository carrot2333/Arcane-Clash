export const MAP_SIZE = 96;
export const TILE = 16;
export const BASE_SPEED = 3;
export const CENTER = { x: 48, y: 48 };
export const START_TIME = 0;

export const SIDE_COLORS = {
  blue: { main: '#4dabf7', dark: '#1864ab', light: '#a5d8ff' },
  red: { main: '#ff6b6b', dark: '#c92a2a', light: '#ffc9c9' },
  neutral: { main: '#ffd166', dark: '#9c6644', light: '#fff3bf' }
};

export const CRYSTAL_TYPES = {
  blue: { w: 2, h: 2, amount: 3000, color: '#4dabf7', dark: '#1864ab', light: '#a5d8ff' },
  purple: { w: 3, h: 3, amount: 4000, color: '#b197fc', dark: '#6741d9', light: '#e5dbff' },
  gold: { w: 3, h: 1, amount: 15000, color: '#ffd166', dark: '#e67700', light: '#fff3bf' }
};

export const BUILDINGS = {
  mainBase: {
    name: '主基地', cost: 0, size: 5, hp: 10000, unlock: 1, radius: 14, queue: 5,
    dropoff: true, train: ['harvester1', 'harvester2', 'harvester3'],
    defense: { range: 10, damage: 35, cooldown: 0.7, type: 'bullet' }, detection: 12
  },
  receiving: {
    name: '分礦接收站', cost: 650, size: 3, hp: 2400, unlock: 1, radius: 14,
    dropoff: true, buildExp: 250, destroyExp: 650
  },
  generator1: {
    name: '小型產能器', cost: 500, size: 2, hp: 1000, unlock: 1, energy: 15,
    buildExp: 200, destroyExp: 500, category: 'generator'
  },
  generator2: {
    name: '中型產能核心', cost: 1500, size: 3, hp: 2500, unlock: 8, energy: 55,
    buildExp: 600, destroyExp: 1500, category: 'generator'
  },
  generator3: {
    name: '超巨型反應爐', cost: 6000, size: 4, hp: 6000, unlock: 20, energy: 260,
    buildExp: 2000, destroyExp: 3000, category: 'generator'
  },
  barracks: {
    name: '基礎兵營', cost: 400, size: 3, hp: 1200, unlock: 1, queue: 5,
    buildExp: 150, destroyExp: 400, category: 'barracks',
    train: ['normalSoldier', 'gunner', 'bulwark', 'frostGunner', 'charger']
  },
  lab: {
    name: '特戰實驗所', cost: 900, size: 3, hp: 1800, unlock: 8, queue: 5,
    buildExp: 350, destroyExp: 900, category: 'lab',
    train: ['miner', 'darkMatter', 'polarCore', 'combatAngel', 'poisonStinger']
  },
  factory: {
    name: '重裝工廠', cost: 1200, size: 4, hp: 2600, unlock: 6, queue: 5,
    buildExp: 450, destroyExp: 1200, category: 'factory',
    train: ['siegeCar', 'iceBuilder', 'heavyArmor', 'artillery', 'titan']
  },
  gunTower: {
    name: '哨戒機槍塔', cost: 300, size: 2, hp: 850, unlock: 1,
    buildExp: 100, destroyExp: 250, category: 'tower',
    defense: { range: 9, damage: 28, cooldown: 0.7, type: 'bullet' }
  },
  radarTower: {
    name: '偵測雷達塔', cost: 400, size: 2, hp: 900, unlock: 6,
    buildExp: 150, destroyExp: 350, category: 'tower', detection: 12,
    defense: { range: 7, damage: 15, cooldown: 1.5, type: 'bullet' }, slowAura: 7
  },
  mortarTower: {
    name: '迫擊砲塔', cost: 750, size: 2, hp: 1300, unlock: 8,
    buildExp: 250, destroyExp: 600, category: 'tower',
    defense: { range: 12, minRange: 3, damage: 110, cooldown: 2.8, type: 'explosive', splash: 55, splashRadius: 2.2 }
  },
  outpost: {
    name: '前哨視野塔', cost: 0, size: 2, hp: 500, unlock: 1,
    detection: 18, energy: 5, category: 'outpost'
  }
};

export const BUILDABLE = [
  'receiving', 'generator1', 'generator2', 'generator3', 'barracks', 'lab', 'factory',
  'gunTower', 'radarTower', 'mortarTower'
];

export const UNITS = {
  harvester1: {
    name: '基礎採礦車', cost: 500, resource: 'crystals', hp: 400, speed: 0.83,
    unlock: 1, trainTime: 4, capacity: 125, radius: 0.55, harvester: true, bounty: 0
  },
  harvester2: {
    name: '渦輪擴容採礦車', cost: 750, resource: 'crystals', hp: 800, speed: 1.3,
    unlock: 6, trainTime: 5, capacity: 250, radius: 0.6, harvester: true, bounty: 0
  },
  harvester3: {
    name: '重裝武裝採礦車', cost: 2000, resource: 'crystals', hp: 2200, speed: 0.73,
    unlock: 15, trainTime: 7, capacity: 500, radius: 0.7, harvester: true, bounty: 0
  },
  lightSoldier: {
    name: '輕甲士兵', cost: 500, hp: 180, armor: 250, speed: 1.6, range: 0.7,
    damage: 18, cooldown: 0.8, attackType: 'melee', armorType: 'light', radius: 0.35,
    summon: true, bounty: 0
  },
  heavySoldier: {
    name: '重甲士兵', cost: 750, hp: 180, armor: 500, speed: 1.2, range: 0.7,
    damage: 22, cooldown: 1, attackType: 'melee', armorType: 'iron', radius: 0.4,
    summon: true, bounty: 0
  },
  normalSoldier: {
    name: '普通士兵', cost: 120, hp: 180, speed: 1.6, range: 0.7, damage: 18,
    cooldown: 0.8, attackType: 'melee', armorType: 'light', radius: 0.35,
    building: 'barracks', unlock: 1, trainTime: 2.5, bounty: 18
  },
  gunner: {
    name: '槍手', cost: 250, hp: 360, speed: 0.9, range: 8, damage: 35,
    cooldown: 1.2, attackType: 'bullet', armorType: 'light', radius: 0.35,
    building: 'barracks', unlock: 1, trainTime: 3.5, buildingMultiplier: 0.8, bounty: 38
  },
  bulwark: {
    name: '重裝堡壘', cost: 400, hp: 400, armor: 900, speed: 0.65, range: 0.8,
    damage: 15, cooldown: 1.5, attackType: 'melee', armorType: 'iron', radius: 0.5,
    building: 'barracks', unlock: 1, trainTime: 4.5, blocksProjectiles: true, bounty: 60
  },
  frostGunner: {
    name: '凝霜槍手', cost: 450, hp: 380, speed: 0.9, range: 8, damage: 30,
    cooldown: 1.4, attackType: 'bullet', armorType: 'light', radius: 0.35,
    building: 'barracks', unlock: 4, trainTime: 5, immuneSlow: true,
    slow: { amount: 0.35, duration: 2.5 }, bigShot: { every: 5, damage: 60, splash: 20, radius: 2, slow: 0.4, duration: 3 }, bounty: 68
  },
  charger: {
    name: '大突進', cost: 700, hp: 350, armor: 650, speed: 1.05, range: 0.8,
    damage: 36, cooldown: 1.1, attackType: 'melee', armorType: 'iron', radius: 0.45,
    building: 'barracks', unlock: 7, trainTime: 6.5, charge: { range: 8, cooldown: 11, damage: 110, speed: 2.4 }, bounty: 105
  },
  siegeCar: {
    name: '攻城車', cost: 600, hp: 420, speed: 1.8, range: 0.8, damage: 0,
    cooldown: 1, attackType: 'explosive', armorType: 'mechanical', radius: 0.5,
    building: 'factory', unlock: 6, trainTime: 5.5, immuneSlow: true, kamikaze: true,
    blast: { radius: 1.5, damage: 240, targetDamage: 400, generatorMultiplier: 1.5 }, bounty: 90
  },
  iceBuilder: {
    name: '寒冰構築者', cost: 1150, hp: 650, speed: 0.7, range: 7, damage: 0,
    cooldown: 6, attackType: 'spell', armorType: 'light', radius: 0.4,
    building: 'factory', unlock: 12, trainTime: 7.5, summonBarrier: true, bounty: 173
  },
  heavyArmor: {
    name: '超重甲', cost: 1400, hp: 600, armor: 1300, armorLayers: 2, speed: 0.65,
    range: 0.9, damage: 20, cooldown: 1.6, attackType: 'melee', armorType: 'iron', radius: 0.65,
    building: 'factory', unlock: 13, trainTime: 9.5, generatorMultiplier: 3,
    resist: { explosive: 0.25, melee: 0.25 }, taunt: { range: 4, cooldown: 12, duration: 2.5 }, bounty: 210
  },
  artillery: {
    name: '攻城機', cost: 1800, hp: 750, speed: 0.5, range: 9, damage: 140,
    cooldown: 2.8, attackType: 'explosive', armorType: 'mechanical', radius: 0.65,
    building: 'factory', unlock: 16, trainTime: 11, siegeRange: 16, minRange: 4,
    splash: 50, splashRadius: 2.5, burstChance: 0.3, burstDamage: 260, burstSplash: 110,
    generatorMultiplier: 1.5, bounty: 270
  },
  titan: {
    name: '泰坦', cost: 4200, hp: 3600, speed: 0.65, range: 1.2, damage: 260,
    cooldown: 2, attackType: 'melee', armorType: 'giant', radius: 0.9,
    building: 'factory', unlock: 20, trainTime: 18, warmup: 4,
    resist: { bullet: 0.55, spore: 0.6, melee: 0.35, explosive: 0.3 },
    immune: ['freeze', 'stun', 'interrupt'], bounty: 630
  },
  miner: {
    name: '礦工', cost: 850, hp: 350, armor: 150, speed: 0.95, range: 0.8,
    damage: 32, cooldown: 1, attackType: 'melee', armorType: 'iron', radius: 0.4,
    building: 'lab', unlock: 9, trainTime: 6, burrow: true, bounty: 128
  },
  darkMatter: {
    name: '暗物質', cost: 950, hp: 1200, speed: 1, range: 0.8, damage: 32,
    cooldown: 1.2, attackType: 'melee', armorType: 'energy', radius: 0.45,
    building: 'lab', unlock: 10, trainTime: 6.5, resist: { bullet: 0.75 },
    summonOnHalf: 'lightSoldier', summonOnDeath: 'lightSoldier', bounty: 143
  },
  polarCore: {
    name: '極性吸附核心', cost: 900, hp: 500, speed: 0.75, range: 6, damage: 0,
    cooldown: 7, attackType: 'spell', armorType: 'light', radius: 0.4,
    building: 'lab', unlock: 11, trainTime: 7, detection: 9, slowAura: 6,
    pulse: { range: 6, duration: 4, shield: 220 }, bounty: 135
  },
  combatAngel: {
    name: '戰鬥天使', cost: 1000, hp: 600, speed: 0.85, range: 5.5, damage: 0,
    cooldown: 5.5, attackType: 'spell', armorType: 'light', radius: 0.4,
    building: 'lab', unlock: 12, trainTime: 7.5, heal: 95, cleanse: true,
    resist: { melee: 0.5 }, bounty: 150
  },
  poisonStinger: {
    name: '毒刺射手', cost: 1250, hp: 480, speed: 0.7, range: 7, damage: 12,
    cooldown: 0.9, attackType: 'spore', armorType: 'light', radius: 0.35,
    building: 'lab', unlock: 14, trainTime: 8, poison: { stacks: 12, duration: 4 }, bounty: 188
  },
  frostling: {
    name: '霜凍小射手', cost: 0, hp: 220, speed: 1, range: 6, damage: 18,
    cooldown: 1.4, attackType: 'bullet', armorType: 'light', radius: 0.3,
    summon: true, bounty: 0, slow: { amount: 0.25, duration: 2 }, lifetime: 30
  },
  iceBarrier: {
    name: '寒冰路障', cost: 0, hp: 450, speed: 0, range: 0, damage: 0,
    cooldown: 1, attackType: 'none', armorType: 'light', radius: 0.5,
    summon: true, bounty: 0, lifetime: 12, structure: true
  },
  iceWall: {
    name: '寒冰盾牆', cost: 0, hp: 1300, speed: 0, range: 0, damage: 0,
    cooldown: 1, attackType: 'none', armorType: 'light', radius: 0.7,
    summon: true, bounty: 0, lifetime: 18, structure: true, blocksProjectiles: true
  }
};

export const BOSSES = {
  flameCore: {
    name: '烈焰核心', hp: 2800, speed: 1, range: 3, damage: 45, cooldown: 5,
    attackType: 'explosive', armorType: 'giant', radius: 1.1, bountyExp: 1000,
    crystals: 0, energy: 450, immune: ['slow', 'freeze'], aura: { radius: 3, damage: 18 }
  },
  cornerGuard: {
    name: '狂暴重甲衛士', hp: 2000, armor: 1600, speed: 1.25, range: 1, damage: 120,
    cooldown: 10, attackType: 'melee', armorType: 'iron', radius: 0.9, bountyExp: 750,
    crystals: 800, energy: 0, enrageArmor: 1600
  },
  frostGiant: {
    name: '霜凍巨像', hp: 7000, speed: 0.75, range: 6, damage: 45, cooldown: 4,
    attackType: 'spell', armorType: 'giant', radius: 1.3, bountyExp: 1500,
    crystals: 650, energy: 600, resist: { bullet: 0.2 }, immune: ['freeze', 'stun'],
    summon: 'frostling', deathShells: 5
  },
  warMech: {
    name: '終局戰爭機甲', hp: 15000, speed: 0.6, range: 12, damage: 45, cooldown: 1.2,
    attackType: 'bullet', armorType: 'giant', radius: 1.5, bountyExp: 2500,
    crystals: 1500, energy: 1200, resist: { explosive: 0.3, melee: 0.4 },
    immune: ['freeze', 'stun', 'interrupt'], phases: true
  }
};

function cluster(list, type, x, y) {
  const def = CRYSTAL_TYPES[type];
  list.push({
    id: `crystal-${list.length + 1}`,
    kind: 'crystal',
    type,
    x,
    y,
    w: def.w,
    h: def.h,
    amount: def.amount,
    maxAmount: def.amount
  });
}

function sideMine(list, cx, cy) {
  for (let i = 0; i < 6; i += 1) {
    cluster(list, 'blue', cx + (i % 3) * 3, cy + Math.floor(i / 3) * 4);
  }
  cluster(list, 'purple', cx, cy + 8);
  cluster(list, 'purple', cx + 4, cy + 8);
}

export function createCrystalField() {
  const clusters = [];
  for (let i = 0; i < 6; i += 1) {
    cluster(clusters, 'blue', 3 + (i % 3) * 3, 34 + Math.floor(i / 3) * 5);
    cluster(clusters, 'blue', 90 - (i % 3) * 3, 34 + Math.floor(i / 3) * 5);
  }
  sideMine(clusters, 22, 42);
  sideMine(clusters, 70, 42);
  cluster(clusters, 'gold', 43, 43);
  cluster(clusters, 'gold', 52, 43);
  cluster(clusters, 'gold', 43, 53);
  cluster(clusters, 'gold', 52, 53);
  for (const [x, y] of [[3, 3], [89, 3], [3, 89], [89, 89]]) {
    cluster(clusters, 'blue', x, y);
    cluster(clusters, 'blue', x + 3, y);
    cluster(clusters, 'purple', x, y + 3);
  }
  return clusters;
}

export function createStartingEntities() {
  const entities = [];
  let id = 1;
  const addBuilding = (side, type, x, y) => {
    const def = BUILDINGS[type];
    entities.push({
      id: id++, kind: 'building', type, side, x, y, w: def.size, h: def.size,
      hp: def.hp, maxHp: def.hp, armor: 0, maxArmor: 0, radius: def.size / 2,
      cooldown: 0, queue: [], rally: null
    });
  };
  const addUnit = (side, type, x, y) => {
    const def = UNITS[type];
    entities.push({
      id: id++, kind: 'unit', type, side, x, y, hp: def.hp, maxHp: def.hp,
      armor: def.armor ?? 0, maxArmor: (def.armor ?? 0) * (def.armorLayers ?? 1),
      armorLayers: def.armorLayers ?? 1, cooldown: 0, order: null, state: 'idle',
      cargo: 0, targetCluster: null, burrowed: false, statuses: {}, age: 0, shots: 0,
      abilityTimer: def.charge?.cooldown ?? def.taunt?.cooldown ?? def.pulse?.cooldown ?? def.cooldown ?? 0,
      halfSummoned: false
    });
  };
  addBuilding('blue', 'mainBase', 14, 48);
  addBuilding('blue', 'generator1', 8, 56);
  addBuilding('blue', 'barracks', 14, 58);
  addUnit('blue', 'harvester1', 18, 47);
  addUnit('blue', 'harvester1', 18, 51);
  addBuilding('red', 'mainBase', 82, 48);
  addBuilding('red', 'generator1', 88, 56);
  addBuilding('red', 'barracks', 82, 58);
  addUnit('red', 'harvester1', 78, 47);
  addUnit('red', 'harvester1', 78, 51);
  return { entities, nextId: id };
}
