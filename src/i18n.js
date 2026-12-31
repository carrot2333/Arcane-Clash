export const LANGUAGES = ['zh-CN', 'zh-TW', 'en', 'fr', 'de', 'es', 'pt', 'ja', 'ko'];

const common = {
  en: {
    title: 'Arcane Clash', language: 'Language', build: 'Build', controls: 'WASD/arrows or left-drag: camera · Shift+left-drag: box select · Right-click: move/attack · B: burrow · F: siege mode',
    crystals: 'Crystals', energy: 'Energy', beacon: 'XP Beacon', place: 'Place', cancel: 'Cancel', train: 'Train', ability: 'Ability (B/F)', restart: 'Restart',
    noSelection: 'No selection', victory: 'Victory! The red base was destroyed.', defeat: 'Defeat! Your base was destroyed.', draw: 'Draw!',
    'reason-level': 'Level requirement not met', 'reason-crystals': 'Not enough crystals', 'reason-energy': 'Not enough energy', 'reason-overlap': 'Overlaps another building or crystal',
    'reason-radius': 'Must be within 14 tiles of your base or receiving station', 'reason-bounds': 'Outside the map', 'reason-crystal': 'Overlaps a crystal cluster',
    'reason-queue': 'Production queue is full', 'reason-invalid': 'Invalid selection', 'reason-select-building': 'Select a production building first'
  },
  'zh-CN': {
    title: 'Arcane Clash', language: '语言', build: '建造', controls: 'WASD/方向键或左键拖曳：镜头 · Shift+左键拖曳：框选 · 右键：移动/攻击 · B：潜地 · F：架炮',
    crystals: '水晶', energy: '能量', beacon: '经验信标', place: '放置', cancel: '取消', train: '训练', ability: '技能 (B/F)', restart: '重新开始',
    noSelection: '未选择', victory: '胜利！红色基地已被摧毁。', defeat: '失败！你的基地已被摧毁。', draw: '平局！',
    'reason-level': '等级要求不足', 'reason-crystals': '水晶不足', 'reason-energy': '能量不足', 'reason-overlap': '与其他建築或水晶重叠',
    'reason-radius': '必须在主基地或分礦接收站14格范围内', 'reason-bounds': '超出地圖範圍', 'reason-crystal': '与水晶簇重叠',
    'reason-queue': '生产队列已满', 'reason-invalid': '选择无效', 'reason-select-building': '请先选择生产建築'
  },
  'zh-TW': {
    title: 'Arcane Clash', language: '語言', build: '建造', controls: 'WASD/方向鍵或左鍵拖曳：鏡頭 · Shift+左鍵拖曳：框選 · 右鍵：移動/攻擊 · B：潛地 · F：架砲',
    crystals: '水晶', energy: '能量', beacon: '經驗信標', place: '放置', cancel: '取消', train: '訓練', ability: '技能 (B/F)', restart: '重新開始',
    noSelection: '未選擇', victory: '勝利！紅色基地已被摧毀。', defeat: '失敗！你的基地已被摧毀。', draw: '平手！',
    'reason-level': '等級要求不足', 'reason-crystals': '水晶不足', 'reason-energy': '能量不足', 'reason-overlap': '與其他建築或水晶重疊',
    'reason-radius': '必須在主基地或分礦接收站14格範圍內', 'reason-bounds': '超出地圖範圍', 'reason-crystal': '與水晶簇重疊',
    'reason-queue': '生產佇列已滿', 'reason-invalid': '選擇無效', 'reason-select-building': '請先選擇生產建築'
  },
  fr: {
    title: 'Arcane Clash', language: 'Langue', build: 'Construire', controls: 'WASD/flèches ou glisser au gauche : caméra · Maj+clic gauche/glisser : sélection par zone · Clic droit : déplacer/attaquer · B : terrer · F : mode siège',
    crystals: 'Cristaux', energy: 'Énergie', beacon: 'Balise XP', place: 'Placer', cancel: 'Annuler', train: 'Recruter', ability: 'Capacité (B/F)', restart: 'Recommencer',
    noSelection: 'Aucune sélection', victory: 'Victoire ! La base rouge a été détruite.', defeat: 'Défaite ! Votre base a été détruite.', draw: 'Match nul !',
    'reason-level': 'Niveau insuffisant', 'reason-crystals': 'Cristaux insuffisants', 'reason-energy': 'Énergie insuffisante', 'reason-overlap': 'Chevauche un bâtiment ou un cristal',
    'reason-radius': 'Doit être à 14 cases d’une base ou d’une station de réception', 'reason-bounds': 'Hors de la carte', 'reason-crystal': 'Chevauche un amas de cristaux',
    'reason-queue': 'File de production pleine', 'reason-invalid': 'Sélection invalide', 'reason-select-building': 'Sélectionnez d’abord un bâtiment de production'
  },
  de: {
    title: 'Arcane Clash', language: 'Sprache', build: 'Bauen', controls: 'WASD/Pfeile oder Linksklick-Ziehen: Kamera · Shift+Linksklick-Ziehen: Bereich auswählen · Rechtsklick: bewegen/angreifen · B: graben · F: Belagerungsmodus',
    crystals: 'Kristalle', energy: 'Energie', beacon: 'XP-Bake', place: 'Platzieren', cancel: 'Abbrechen', train: 'Rekrutieren', ability: 'Fähigkeit (B/F)', restart: 'Neu starten',
    noSelection: 'Keine Auswahl', victory: 'Sieg! Die rote Basis wurde zerstört.', defeat: 'Niederlage! Deine Basis wurde zerstört.', draw: 'Unentschieden!',
    'reason-level': 'Stufe nicht erreicht', 'reason-crystals': 'Nicht genug Kristalle', 'reason-energy': 'Nicht genug Energie', 'reason-overlap': 'Überschneidet sich mit Gebäude oder Kristall',
    'reason-radius': 'Muss innerhalb von 14 Feldern der Basis oder Empfangsstation liegen', 'reason-bounds': 'Außerhalb der Karte', 'reason-crystal': 'Überschneidet sich mit Kristallcluster',
    'reason-queue': 'Produktionswarteschlange voll', 'reason-invalid': 'Ungültige Auswahl', 'reason-select-building': 'Wähle zuerst ein Produktionsgebäude'
  },
  es: {
    title: 'Arcane Clash', language: 'Idioma', build: 'Construir', controls: 'WASD/flechas o arrastrar con botón izquierdo: cámara · Mayús+clic izquierdo/arrastrar: selección por área · Clic derecho: mover/atacar · B: excavar · F: modo sitio',
    crystals: 'Cristales', energy: 'Energía', beacon: 'Baliza XP', place: 'Colocar', cancel: 'Cancelar', train: 'Reclutar', ability: 'Habilidad (B/F)', restart: 'Reiniciar',
    noSelection: 'Sin selección', victory: '¡Victoria! La base roja fue destruida.', defeat: '¡Derrota! Tu base fue destruida.', draw: '¡Empate!',
    'reason-level': 'Nivel insuficiente', 'reason-crystals': 'Cristales insuficientes', 'reason-energy': 'Energía insuficiente', 'reason-overlap': 'Se superpone a un edificio o cristal',
    'reason-radius': 'Debe estar a 14 casillas de tu base o estación de recepción', 'reason-bounds': 'Fuera del mapa', 'reason-crystal': 'Se superpone a un grupo de cristales',
    'reason-queue': 'Cola de producción llena', 'reason-invalid': 'Selección no válida', 'reason-select-building': 'Selecciona primero un edificio de producción'
  },
  pt: {
    title: 'Arcane Clash', language: 'Idioma', build: 'Construir', controls: 'WASD/setas ou arrastar com o botão esquerdo: câmera · Shift+clique esquerdo/arrastar: seleção por área · Clique direito: mover/atacar · B: escavar · F: modo cerco',
    crystals: 'Cristais', energy: 'Energia', beacon: 'Baliza XP', place: 'Colocar', cancel: 'Cancelar', train: 'Recrutar', ability: 'Habilidade (B/F)', restart: 'Reiniciar',
    noSelection: 'Sem seleção', victory: 'Vitória! A base vermelha foi destruída.', defeat: 'Derrota! Sua base foi destruída.', draw: 'Empate!',
    'reason-level': 'Nível insuficiente', 'reason-crystals': 'Cristais insuficientes', 'reason-energy': 'Energia insuficiente', 'reason-overlap': 'Sobrepõe edificio ou cristal',
    'reason-radius': 'Deve estar a 14 casas da base ou estação de réception', 'reason-bounds': 'Fora do mapa', 'reason-crystal': 'Sobrepõe grupo de cristais',
    'reason-queue': 'Fila de produção cheia', 'reason-invalid': 'Seleção inválida', 'reason-select-building': 'Selecione primeiro um edificio de produção'
  },
  ja: {
    title: 'Arcane Clash', language: '言語', build: '建設', controls: 'WASD/矢印キーまたは左ボタンドラッグ：カメラ · Shift+左クリック/ドラッグ：範囲選択 · 右クリック：移動/攻撃 · B：潜行 · F：砲撃モード',
    crystals: 'クリスタル', energy: 'エネルギー', beacon: '経験値ビーコン', place: '配置', cancel: 'キャンセル', train: '訓練', ability: '能力 (B/F)', restart: '再開始',
    noSelection: '未選択', victory: '勝利！赤の基地が破壊されました。', defeat: '敗北！あなたの基地が破壊されました。', draw: '引き分け！',
    'reason-level': 'レベル要件を満たしていません', 'reason-crystals': 'クリスタル不足', 'reason-energy': 'エネルギー不足', 'reason-overlap': '他の建物またはクリスタルと重なっています',
    'reason-radius': '基地または受信ステーションから14マス以内に配置してください', 'reason-bounds': 'マップ外です', 'reason-crystal': 'クリスタル群と重なっています',
    'reason-queue': '生産キューが満杯です', 'reason-invalid': '無効な選択です', 'reason-select-building': '先に生産建物を選択してください'
  },
  ko: {
    title: 'Arcane Clash', language: '언어', build: '건축', controls: 'WASD/화살표 또는 왼쪽 버튼 드래그: 카메라 · Shift+왼쪽 클릭/드래그: 영역 선택 · 오른쪽 클릭: 이동/공격 · B: 잠수 · F: 포격 모드',
    crystals: '크리스털', energy: '에너지', beacon: '경험치 비콘', place: '배치', cancel: '취소', train: '훈련', ability: '능력 (B/F)', restart: '다시 시작',
    noSelection: '선택 없음', victory: '승리! 적색 기지가 파괴되었습니다.', defeat: '패배! 내 기지가 파괴되었습니다.', draw: '무승부!',
    'reason-level': '레벨 요구 조건을 충족하지 못했습니다', 'reason-crystals': '크리스털不足', 'reason-energy': '에너지不足', 'reason-overlap': '다른 건물 또는 크리스털과 겹칩니다',
    'reason-radius': '기지 또는 수신 스테이션에서 14칸 이내에 배치해야 합니다', 'reason-bounds': '지도 범위 밖입니다', 'reason-crystal': '크리스털 군락과 겹칩니다',
    'reason-queue': '생산 대기열이 가득 찼습니다', 'reason-invalid': '잘못된 선택입니다', 'reason-select-building': '먼저 생산 건물을 선택하세요'
  }
};

export const translations = common;

export function translate(lang, key, vars = {}) {
  const table = translations[lang] ?? translations.en;
  let text = table[key] ?? translations.en[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}
