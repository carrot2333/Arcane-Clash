const LANGUAGES = ['zh-CN', 'zh-TW', 'en', 'fr', 'de', 'es', 'pt', 'ja', 'ko'];

const NAMES = {
  mainBase: ['主基地', '主基地', 'Main Base', 'Base principale', 'Hauptbasis', 'Base principal', 'Base principal', '主基地', '주 기지'],
  receiving: ['分礦接收站', '分礦接收站', 'Receiving Station', 'Station de réception', 'Empfangsstation', 'Estación de recepción', 'Estação de recebimento', '受付ステーション', '수신 스테이션'],
  generator1: ['小型產能器', '小型產能器', 'Small Generator', 'Petit générateur', 'Kleiner Generator', 'Generador pequeño', 'Gerador pequeno', '小型発電機', '소형 발전기'],
  generator2: ['中型產能核心', '中型產能核心', 'Medium Power Core', 'Cœur de puissance moyen', 'Mittlerer Kraftkern', 'Núcleo de potencia medio', 'Núcleo de potência médio', '中型パワーコア', '중형 전원 코어'],
  generator3: ['超巨型反應爐', '超巨型反應爐', 'Ultra Reactor', 'Réacteur ultrageant', 'Ultra-Reaktor', 'Reactor ultragiant', 'Reator ultragiante', '超巨大反応炉', '초거대 반응로'],
  barracks: ['基礎兵營', '基礎兵營', 'Barracks', 'Caserne', 'Kaserne', 'Cuartel', 'Quartel', '兵営', '병영'],
  lab: ['特戰實驗所', '特戰實驗所', 'Special Operations Lab', 'Laboratoire d\'opérations spéciales', 'Speziallabor', 'Laboratorio de operaciones especiales', 'Laboratório de operações especiais', '特戦研究所', '특전研究所'],
  factory: ['重裝工廠', '重裝工廠', 'Heavy Factory', 'Usine lourde', 'Schwerfabrik', 'Fábrica pesada', 'Fábrica pesada', '重工場', '중공공장'],
  gunTower: ['哨戒機槍塔', '哨戒機槍塔', 'Sentry Gun Tower', 'Tour de mitrailleuse', 'MG-Geschützturm', 'Torre de ametralladora', 'Torre de metralhadora', '哨戒マシンガンタワー', '경계기관총타워'],
  radarTower: ['偵測雷達塔', '偵測雷達塔', 'Detection Radar Tower', 'Tour radar de détection', 'Spähradar-Turm', 'Torre radar de detección', 'Torre de radar de detecção', '偵測レーダータワー', '탐지 레이더 타워'],
  mortarTower: ['迫擊砲塔', '迫擊砲塔', 'Mortar Tower', 'Tour de mortier', 'Mörser-Turm', 'Torre de mortero', 'Torre de morteiro', '迫撃砲タワー', '박격포 타워'],
  outpost: ['前哨視野塔', '前哨視野塔', 'Forward Outpost', 'Avant-poste', 'Vorderposten', 'Puesto de observación', 'Posto de observação', '前哨展望塔', '전초 관측타워'],
  harvester1: ['基礎採礦車', '基礎採礦車', 'Basic Harvester', 'Moissonneur de base', 'Basis-Ernteträger', 'Cosechadora básica', 'Colheitadeira básica', '基本採掘車', '기본 채취차'],
  harvester2: ['渦輪擴容採礦車', '渦輪擴容採礦車', 'Turbo Harvester', 'Moissonneur turbo', 'Turbo-Ernteträger', 'Cosechadora turbo', 'Colheitadeira turbo', 'ターボ採掘車', '터보 채취차'],
  harvester3: ['重裝武裝採礦車', '重裝武裝採礦車', 'Heavy Harvester', 'Moissonneur blindé', 'Schwerer Ernteträger', 'Cosechadora blindada', 'Colheitadeira blindada', '重装採掘車', '중장갑 채취차'],
  lightSoldier: ['輕甲士兵', '輕甲士兵', 'Light Soldier', 'Soldat léger', 'Leichter Soldat', 'Soldado ligero', 'Soldado leve', '軽装兵', '경갑병'],
  heavySoldier: ['重甲士兵', '重甲士兵', 'Heavy Soldier', 'Soldat lourd', 'Schwerer Soldat', 'Soldado pesado', 'Soldado pesado', '重装兵', '중갑병'],
  normalSoldier: ['普通士兵', '普通士兵', 'Normal Soldier', 'Soldat standard', 'Standardsoldat', 'Soldado común', 'Soldado comum', '通常兵', '보통 병사'],
  gunner: ['槍手', '槍手', 'Gunner', 'Tireur', 'Schütze', 'Fusilero', 'Atirador', 'ガナー', '총기병'],
  bulwark: ['重裝堡壘', '重裝堡壘', 'Bulwark', 'Bastion', 'Bollwerk', 'Baluarte', 'Baluarte', '重装堡塁', '중장갑 보루'],
  frostGunner: ['凝霜槍手', '凝霜槍手', 'Frost Gunner', 'Tireur givrant', 'Frostschütze', 'Artillero de escarcha', 'Atirador de geada', '凝霜ガナー', '서리 총기병'],
  charger: ['大突進', '大突進', 'Charger', 'Charcheur', 'Sturmramme', 'Cargador', 'Carregador', '突進兵', '돌진병'],
  siegeCar: ['攻城車', '攻城車', 'Siege Car', 'Voiture de siège', 'Belagerungsfahrzeug', 'Coche de asedio', 'Carro de cerco', '攻城車', '공성차'],
  iceBuilder: ['寒冰構築者', '寒冰構築者', 'Ice Builder', 'Constructeur de glace', 'Eisbauer', 'Constructor de hielo', 'Construtor de gelo', '氷結構築者', '얼음 구축자'],
  heavyArmor: ['超重甲', '超重甲', 'Heavy Armor', 'Armure lourde', 'Schwerer Panzer', 'Armadura pesada', 'Armadura pesada', '重装甲', '중장갑'],
  artillery: ['攻城機', '攻城機', 'Siege Artillery', 'Artillerie de siège', 'Belagerungsartillerie', 'Artillería de asedio', 'Artilharia de cerco', '攻城砲', '공성포'],
  titan: ['泰坦', '泰坦', 'Titan', 'Titan', 'Titan', 'Titán', 'Titã', 'ティタン', '티탄'],
  miner: ['礦工', '礦工', 'Miner', 'Mineur', 'Minenarbeiter', 'Minero', 'Mineiro', '掘削兵', '광부'],
  darkMatter: ['暗物質', '暗物質', 'Dark Matter', 'Matière obscure', 'Dunkle Materie', 'Materia oscura', 'Matéria escura', 'ダークマター', '암흑 물질'],
  polarCore: ['極性吸附核心', '極性吸附核心', 'Polar Core', 'Cœur polaire', 'Polar kern', 'Núcleo polar', 'Núcleo polar', '極性吸着コア', '극성 흡착 코어'],
  combatAngel: ['戰鬥天使', '戰鬥天使', 'Combat Angel', 'Ange de combat', 'Kampfengel', 'Ángel de combate', 'Anjo de combate', '戦闘天使', '전투 천사'],
  poisonStinger: ['毒刺射手', '毒刺射手', 'Poison Stinger', 'Dard empoisonné', 'Giftstachel', 'Flecha venenosa', 'Dardo venenoso', '毒針射手', '독침 사수'],
  frostling: ['霜凍小射手', '霜凍小射手', 'Frostling', 'Petit givrant', 'Frostling', 'Pequeño escarchado', 'Pequeno geado', '霜気小射手', '서리 소사수'],
  iceBarrier: ['寒冰路障', '寒冰路障', 'Ice Barrier', 'Barrière de glace', 'Eisbarriere', 'Barrera de hielo', 'Barreira de gelo', '氷の路障', '얼음障벽'],
  iceWall: ['寒冰盾牆', '寒冰盾牆', 'Ice Wall', 'Mur de glace', 'Eiswand', 'Muro de hielo', 'Muralha de gelo', '氷の盾壁', '얼음盾벽'],
  flameCore: ['烈焰核心', '烈焰核心', 'Flame Core', 'Cœur de flamme', 'Flammen kern', 'Núcleo de llama', 'Núcleo de chama', '炎焔コア', '염염 코어'],
  cornerGuard: ['狂暴重甲衛士', '狂暴重甲衛士', 'Berserk Guard', 'Gardien furieux', 'Berserker-Wache', 'Guardián furioso', 'Guardião furioso', '狂暴重装衛士', '광폭 중장갑 수호자'],
  frostGiant: ['霜凍巨像', '霜凍巨像', 'Frost Giant', 'Géant de givre', 'Frostriese', 'Gigante de escarcha', 'Gigante de geada', '霜凍巨像', '서리 거대 거인'],
  warMech: ['終局戰爭機甲', '終局戰爭機甲', 'War Mech', 'Machine de guerre', 'Kriegsmech', 'Mech de guerra', 'Mecha de guerra', '終末戦争メカ', '종말 전쟁 메카']
};

export function localizedName(type, lang = 'en', fallback = '') {
  const names = NAMES[type];
  if (!names) return fallback;
  const index = LANGUAGES.indexOf(lang);
  return names[index >= 0 ? index : 2] ?? fallback;
}
