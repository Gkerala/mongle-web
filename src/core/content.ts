// 몽글몽글 원정대 — all original content: elements, cards, friends (characters), items, fruits, chapters.
// One entry per line on purpose: tools/gen_art.py reads ids/elements/kinds from this file to draw the art.

export type El = 'fire' | 'water' | 'leaf' | 'star';
export const ELEMENTS: El[] = ['fire', 'water', 'leaf', 'star'];
export const EL_NAMES: Record<El, string> = { fire: '불꽃', water: '물방울', leaf: '새싹', star: '별빛' };
export const EL_COLORS: Record<El, string> = { fire: '#ff8a5c', water: '#5cb8ff', leaf: '#7fd068', star: '#ffc94d' };
// Fire beats leaf, leaf beats water, water beats fire. Star is neutral.
export const BEATS: Record<El, El | null> = { fire: 'leaf', leaf: 'water', water: 'fire', star: null };
export const elementMult = (atk: El, def: El) => (BEATS[atk] === def ? 1.5 : BEATS[def] === atk ? 0.75 : 1);

export type Kind = 'atk' | 'skill' | 'power';
export interface CardDef {
  id: string; name: string; el: El; kind: Kind; cost: number;
  dmg?: number; hits?: number; all?: boolean;   // damage (+ user's power), hits, every enemy
  block?: number; draw?: number; energy?: number; heal?: number;
  str?: number;                                  // + strength (this battle)
  weak?: number; vuln?: number; burn?: number;   // statuses on the target(s)
  thorns?: number;                               // damage back to attackers this turn
  slam?: boolean;                                // damage = current block
  exhaust?: boolean;                             // removed for the rest of the battle
}

export const CARDS: CardDef[] = [
  // ---- 별빛 (neutral) ----
  { id: 'bump', name: '콩 박치기', el: 'star', kind: 'atk', cost: 1, dmg: 6 },
  { id: 'fluff', name: '폭신 방어', el: 'star', kind: 'skill', cost: 1, block: 5 },
  { id: 'stardust', name: '별가루', el: 'star', kind: 'atk', cost: 1, dmg: 3, hits: 2 },
  { id: 'cheer', name: '반짝 응원', el: 'star', kind: 'skill', cost: 0, draw: 2, exhaust: true },
  { id: 'nap', name: '낮잠', el: 'star', kind: 'skill', cost: 1, heal: 6 },
  { id: 'stretch', name: '기지개', el: 'star', kind: 'power', cost: 1, str: 2 },
  { id: 'roll', name: '데굴데굴', el: 'star', kind: 'atk', cost: 2, dmg: 13 },
  { id: 'meteor', name: '별똥별', el: 'star', kind: 'atk', cost: 2, dmg: 8, all: true },
  { id: 'lullaby', name: '자장가', el: 'star', kind: 'skill', cost: 1, weak: 2, all: true },
  { id: 'bodyslam', name: '말랑 몸통박치기', el: 'star', kind: 'atk', cost: 1, slam: true },
  { id: 'hug', name: '꼬옥 안아주기', el: 'star', kind: 'skill', cost: 1, block: 8, exhaust: false },
  { id: 'twinkle', name: '반짝반짝', el: 'star', kind: 'skill', cost: 1, energy: 2, exhaust: true },
  // ---- 불꽃 ----
  { id: 'spark', name: '불씨 톡톡', el: 'fire', kind: 'atk', cost: 1, dmg: 5, burn: 2 },
  { id: 'flametail', name: '불꽃 꼬리', el: 'fire', kind: 'atk', cost: 1, dmg: 8 },
  { id: 'campfire', name: '모닥불', el: 'fire', kind: 'skill', cost: 1, burn: 5 },
  { id: 'warmhug', name: '따끈 포옹', el: 'fire', kind: 'atk', cost: 2, dmg: 11, burn: 3 },
  { id: 'firecracker', name: '불꽃 폭죽', el: 'fire', kind: 'atk', cost: 2, dmg: 7, burn: 2, all: true },
  { id: 'blaze', name: '화르륵', el: 'fire', kind: 'atk', cost: 3, dmg: 24 },
  { id: 'passion', name: '열정', el: 'fire', kind: 'power', cost: 1, str: 3, exhaust: true },
  { id: 'hotbreath', name: '뜨거운 입김', el: 'fire', kind: 'atk', cost: 1, dmg: 4, hits: 2 },
  // ---- 물방울 ----
  { id: 'bubble', name: '물방울 퐁', el: 'water', kind: 'atk', cost: 1, dmg: 5, vuln: 1 },
  { id: 'splash', name: '물보라', el: 'water', kind: 'skill', cost: 1, block: 6, draw: 1 },
  { id: 'foam', name: '거품 방울', el: 'water', kind: 'skill', cost: 1, vuln: 2, all: true },
  { id: 'wave', name: '파도 철썩', el: 'water', kind: 'atk', cost: 2, dmg: 12, vuln: 2 },
  { id: 'rain', name: '시원한 비', el: 'water', kind: 'skill', cost: 2, heal: 10, block: 5 },
  { id: 'whirl', name: '소용돌이', el: 'water', kind: 'atk', cost: 2, dmg: 7, all: true },
  { id: 'whalesong', name: '고래 노래', el: 'water', kind: 'skill', cost: 0, draw: 2 },
  { id: 'tsunami', name: '큰 물결', el: 'water', kind: 'atk', cost: 3, dmg: 21, vuln: 2 },
  // ---- 새싹 ----
  { id: 'vine', name: '새싹 채찍', el: 'leaf', kind: 'atk', cost: 1, dmg: 7 },
  { id: 'petals', name: '꽃잎 날리기', el: 'leaf', kind: 'atk', cost: 1, dmg: 3, hits: 3 },
  { id: 'thorn', name: '가시 덩굴', el: 'leaf', kind: 'skill', cost: 1, block: 5, thorns: 3 },
  { id: 'sunbath', name: '햇볕 쬐기', el: 'leaf', kind: 'skill', cost: 1, heal: 7, draw: 1 },
  { id: 'pollen', name: '꽃가루', el: 'leaf', kind: 'skill', cost: 1, weak: 2, all: true },
  { id: 'acorn', name: '도토리 폭탄', el: 'leaf', kind: 'atk', cost: 2, dmg: 12, weak: 1 },
  { id: 'leafshield', name: '잎사귀 방패', el: 'leaf', kind: 'skill', cost: 2, block: 15 },
  { id: 'bigtree', name: '쑥쑥 나무', el: 'leaf', kind: 'power', cost: 3, str: 3, block: 10, exhaust: true },
  // ---- boss-only ----
  { id: 'sporecloud', name: '포자 구름', el: 'leaf', kind: 'skill', cost: 1, weak: 2, vuln: 1, all: true },
  { id: 'capslam', name: '버섯갓 쿵', el: 'leaf', kind: 'atk', cost: 2, dmg: 14 },
  { id: 'yarnwrap', name: '실타래 감기', el: 'star', kind: 'skill', cost: 1, weak: 2, vuln: 2 },
  { id: 'spinbite', name: '빙글 깨물기', el: 'star', kind: 'atk', cost: 1, dmg: 6, hits: 3 },
  { id: 'shellguard', name: '소라 껍데기', el: 'water', kind: 'skill', cost: 1, block: 25 },
  { id: 'clawcrush', name: '집게 꽉', el: 'water', kind: 'atk', cost: 2, dmg: 20, vuln: 1 },
  { id: 'gloomrain', name: '잿빛 비', el: 'star', kind: 'atk', cost: 2, dmg: 9, weak: 1, all: true },
  { id: 'thunder', name: '먹구름 번개', el: 'star', kind: 'atk', cost: 3, dmg: 30 },
  { id: 'darkveil', name: '먹구름 장막', el: 'star', kind: 'power', cost: 1, str: 3, block: 15 },
];

// Card levels at which a friend learns the n-th move of its list.
export const LEARN_LEVELS = [1, 4, 8, 12, 16, 21, 26, 32, 38];

export interface FriendDef {
  id: string; name: string; el: El; desc: string;
  hp: number; pow: number; grd: number;    // at level 1
  gHp: number; gPow: number; gGrd: number; // growth per level
  learn: string[];                         // learned at LEARN_LEVELS
  grow?: [number, string];                 // grows into another form at this level
  rarity: number;                          // 1 common, 2 uncommon, 3 legendary, 0 not recruitable
  boss?: boolean;
}

// pow: added to attack damage; grd: half added to block.
export const FRIENDS: FriendDef[] = [
  // ---- starters (3 growth stages) ----
  { id: 'bulssi', name: '불씨', el: 'fire', desc: '꼬리 끝에 작은 불씨를 달고 다니는 아기 여우. 추우면 꼬리를 안고 잔다.', hp: 22, pow: 1, grd: 1, gHp: 3.2, gPow: 0.45, gGrd: 0.25, learn: ['spark', 'hotbreath', 'campfire', 'flametail', 'warmhug', 'passion', 'firecracker', 'blaze'], grow: [14, 'modak'], rarity: 0 },
  { id: 'modak', name: '모닥', el: 'fire', desc: '불씨가 자라 모닥불처럼 따뜻해졌다. 옆에 있으면 감기에 안 걸린다고.', hp: 22, pow: 1, grd: 1, gHp: 3.4, gPow: 0.5, gGrd: 0.3, learn: ['spark', 'hotbreath', 'campfire', 'flametail', 'warmhug', 'passion', 'firecracker', 'blaze'], grow: [30, 'hwarong'], rarity: 0 },
  { id: 'hwarong', name: '화롱', el: 'fire', desc: '갈기에서 노을빛 불꽃이 일렁이는 여우. 어둠 속 길잡이가 되어 준다.', hp: 22, pow: 1, grd: 1, gHp: 3.6, gPow: 0.56, gGrd: 0.32, learn: ['spark', 'hotbreath', 'campfire', 'flametail', 'warmhug', 'passion', 'firecracker', 'blaze'], rarity: 0 },
  { id: 'pongdang', name: '퐁당', el: 'water', desc: '머리에 물방울을 얹고 다니는 아기 개구리. 물웅덩이만 보면 뛰어든다.', hp: 24, pow: 1, grd: 1, gHp: 3.4, gPow: 0.4, gGrd: 0.3, learn: ['bubble', 'splash', 'foam', 'whalesong', 'wave', 'rain', 'whirl', 'tsunami'], grow: [14, 'pongpong'], rarity: 0 },
  { id: 'pongpong', name: '퐁퐁', el: 'water', desc: '목둘레 거품 목도리가 자랑. 노래를 부르면 비가 온다.', hp: 24, pow: 1, grd: 1, gHp: 3.6, gPow: 0.44, gGrd: 0.34, learn: ['bubble', 'splash', 'foam', 'whalesong', 'wave', 'rain', 'whirl', 'tsunami'], grow: [30, 'cheombeong'], rarity: 0 },
  { id: 'cheombeong', name: '첨벙왕', el: 'water', desc: '호수를 다스리는 개구리 임금님. 왕관은 사실 커다란 물방울이다.', hp: 24, pow: 1, grd: 1, gHp: 3.9, gPow: 0.5, gGrd: 0.38, learn: ['bubble', 'splash', 'foam', 'whalesong', 'wave', 'rain', 'whirl', 'tsunami'], rarity: 0 },
  { id: 'saekong', name: '새콩', el: 'leaf', desc: '머리에 새싹 두 장이 돋은 콩 친구. 햇볕을 쬐면 기분이 좋아진다.', hp: 26, pow: 1, grd: 2, gHp: 3.5, gPow: 0.38, gGrd: 0.36, learn: ['vine', 'thorn', 'petals', 'sunbath', 'pollen', 'acorn', 'leafshield', 'bigtree'], grow: [14, 'kongkong'], rarity: 0 },
  { id: 'kongkong', name: '콩콩', el: 'leaf', desc: '새싹이 귀처럼 길게 자랐다. 콩콩 뛰어다니며 씨앗을 심는다.', hp: 26, pow: 1, grd: 2, gHp: 3.7, gPow: 0.42, gGrd: 0.4, learn: ['vine', 'thorn', 'petals', 'sunbath', 'pollen', 'acorn', 'leafshield', 'bigtree'], grow: [30, 'kongnamu'], rarity: 0 },
  { id: 'kongnamu', name: '콩나무', el: 'leaf', desc: '머리 위 잎사귀가 작은 숲이 되었다. 새들이 둥지를 틀고 산다.', hp: 26, pow: 1, grd: 2, gHp: 4.0, gPow: 0.47, gGrd: 0.45, learn: ['vine', 'thorn', 'petals', 'sunbath', 'pollen', 'acorn', 'leafshield', 'bigtree'], rarity: 0 },
  // ---- friends you can meet ----
  { id: 'banditt', name: '반딧', el: 'fire', desc: '엉덩이가 반짝이는 반딧불이. 밤길 산책을 좋아한다.', hp: 16, pow: 1, grd: 0, gHp: 2.6, gPow: 0.45, gGrd: 0.2, learn: ['spark', 'stardust', 'hotbreath', 'twinkle', 'firecracker', 'flametail'], rarity: 1 },
  { id: 'seongnyang', name: '성냥냥', el: 'fire', desc: '귀 끝에 성냥불이 붙은 고양이. 화나면 불꽃이 커진다.', hp: 20, pow: 2, grd: 0, gHp: 2.9, gPow: 0.52, gGrd: 0.2, learn: ['flametail', 'spark', 'stretch', 'hotbreath', 'warmhug', 'blaze'], rarity: 1 },
  { id: 'gungoma', name: '군고마', el: 'fire', desc: '언제나 김이 모락모락 나는 군고구마. 껍질이 꽤 단단하다.', hp: 28, pow: 0, grd: 2, gHp: 3.6, gPow: 0.35, gGrd: 0.42, learn: ['bump', 'campfire', 'fluff', 'warmhug', 'hug', 'passion'], rarity: 2 },
  { id: 'haeparing', name: '해파링', el: 'water', desc: '젤리처럼 말랑한 해파리. 다리가 몇 개인지 본인도 모른다.', hp: 20, pow: 1, grd: 1, gHp: 2.8, gPow: 0.4, gGrd: 0.28, learn: ['bubble', 'foam', 'whalesong', 'whirl', 'rain', 'tsunami'], rarity: 1 },
  { id: 'mulbang', name: '물방개', el: 'water', desc: '반질반질한 등껍질의 물방개. 수영 대회 우승자.', hp: 22, pow: 2, grd: 1, gHp: 3.0, gPow: 0.5, gGrd: 0.3, learn: ['bubble', 'bump', 'wave', 'splash', 'roll', 'tsunami'], rarity: 1 },
  { id: 'jogaerong', name: '조개롱', el: 'water', desc: '조개껍데기 속에서 빼꼼 내다보는 친구. 진주를 모은다.', hp: 30, pow: 0, grd: 3, gHp: 3.8, gPow: 0.32, gGrd: 0.5, learn: ['splash', 'fluff', 'bubble', 'hug', 'rain', 'wave'], rarity: 2 },
  { id: 'beoseogi', name: '버서기', el: 'leaf', desc: '갓을 모자처럼 쓴 버섯 꼬마. 비 오는 날 쑥쑥 자란다.', hp: 22, pow: 1, grd: 1, gHp: 3.0, gPow: 0.42, gGrd: 0.32, learn: ['vine', 'pollen', 'nap', 'acorn', 'sunbath', 'leafshield'], rarity: 1 },
  { id: 'ipsaebeol', name: '잎새벌', el: 'leaf', desc: '나뭇잎 날개로 붕붕 나는 꿀벌. 꿀보다 이슬을 좋아한다.', hp: 18, pow: 2, grd: 0, gHp: 2.6, gPow: 0.52, gGrd: 0.2, learn: ['petals', 'vine', 'stardust', 'pollen', 'acorn', 'bigtree'], rarity: 1 },
  { id: 'ikkigom', name: '이끼곰', el: 'leaf', desc: '등에 이끼가 폭신하게 자란 곰. 하루 열여섯 시간 잔다.', hp: 32, pow: 1, grd: 2, gHp: 4.0, gPow: 0.45, gGrd: 0.4, learn: ['bump', 'thorn', 'nap', 'leafshield', 'roll', 'bigtree'], rarity: 2 },
  { id: 'mochi', name: '모찌', el: 'star', desc: '찹쌀떡처럼 쫀득한 토끼. 볼을 누르면 쭉 늘어난다.', hp: 24, pow: 1, grd: 1, gHp: 3.3, gPow: 0.42, gGrd: 0.33, learn: ['bump', 'fluff', 'bodyslam', 'hug', 'roll', 'stretch'], rarity: 1 },
  { id: 'somgureum', name: '솜구름', el: 'star', desc: '구름으로 된 양. 털을 깎으면 솜사탕이 된다.', hp: 26, pow: 0, grd: 2, gHp: 3.4, gPow: 0.36, gGrd: 0.4, learn: ['fluff', 'lullaby', 'nap', 'hug', 'cheer', 'meteor'], rarity: 1 },
  { id: 'byeolttong', name: '별똥이', el: 'star', desc: '머리에 작은 별을 단 병아리. 소원을 들어주는 척 한다.', hp: 18, pow: 1, grd: 0, gHp: 2.7, gPow: 0.46, gGrd: 0.22, learn: ['stardust', 'cheer', 'twinkle', 'meteor', 'stretch', 'roll'], rarity: 2 },
  // ---- legendary friends (rare) ----
  { id: 'haesaja', name: '해사자', el: 'fire', desc: '갈기가 햇살로 된 전설의 사자. 해가 뜨는 곳에 산다고 한다.', hp: 30, pow: 3, grd: 2, gHp: 4.2, gPow: 0.62, gGrd: 0.42, learn: ['flametail', 'warmhug', 'passion', 'firecracker', 'blaze', 'meteor'], rarity: 3 },
  { id: 'haneulgorae', name: '하늘고래', el: 'water', desc: '구름 바다를 헤엄치는 전설의 고래. 노래 한 곡에 비가 내린다.', hp: 36, pow: 2, grd: 3, gHp: 4.6, gPow: 0.55, gGrd: 0.48, learn: ['whalesong', 'wave', 'rain', 'whirl', 'tsunami', 'meteor'], rarity: 3 },
  { id: 'supjigi', name: '숲지기', el: 'leaf', desc: '뿔에 꽃이 피는 전설의 사슴. 숲이 아프면 찾아온다.', hp: 34, pow: 2, grd: 3, gHp: 4.4, gPow: 0.55, gGrd: 0.5, learn: ['vine', 'sunbath', 'acorn', 'leafshield', 'bigtree', 'meteor'], rarity: 3 },
  // ---- the witch's side ----
  { id: 'meokgu', name: '먹구름 졸개', el: 'star', desc: '먹구름 마녀의 부하. 화가 나면 이슬비를 뿌린다.', hp: 20, pow: 1, grd: 1, gHp: 3.0, gPow: 0.45, gGrd: 0.3, learn: ['bump', 'lullaby', 'stardust', 'gloomrain'], rarity: 0 },
  { id: 'songi', name: '송이 대장', el: 'leaf', desc: '솜사탕 숲 버섯들의 대장. 마녀의 포자에 홀려 숲을 가로막았다.', hp: 40, pow: 2, grd: 2, gHp: 4.5, gPow: 0.5, gGrd: 0.4, learn: ['sporecloud', 'capslam', 'vine', 'leafshield'], rarity: 0, boss: true },
  { id: 'kkomul', name: '꼬물 거미', el: 'star', desc: '반딧불 동굴의 실뭉치 거미. 털실로 길을 꽁꽁 묶어 버렸다.', hp: 40, pow: 2, grd: 2, gHp: 4.6, gPow: 0.52, gGrd: 0.4, learn: ['yarnwrap', 'spinbite', 'fluff', 'stardust'], rarity: 0, boss: true },
  { id: 'dandansora', name: '단단 소라', el: 'water', desc: '조개 바닷가를 지키던 소라게 기사. 마녀에게 껍데기를 빼앗길까 겁이 났다.', hp: 44, pow: 2, grd: 3, gHp: 4.8, gPow: 0.55, gGrd: 0.5, learn: ['shellguard', 'clawcrush', 'wave', 'bubble'], rarity: 0, boss: true },
  { id: 'meokgureum', name: '먹구름 마녀', el: 'star', desc: '별사탕 등대의 빛을 훔친 잿빛 마녀. 사실은 혼자인 게 싫었을 뿐이다.', hp: 50, pow: 3, grd: 3, gHp: 5.0, gPow: 0.6, gGrd: 0.5, learn: ['gloomrain', 'thunder', 'darkveil', 'yarnwrap'], rarity: 0, boss: true },
];

export type ItemKind = 'heal' | 'energy' | 'draw' | 'block' | 'str' | 'cure' | 'revive' | 'level' | 'exp' | 'equip' | 'snack';
export interface ItemDef {
  id: string; name: string; kind: ItemKind; a: number; tier: number; // tier 1 common .. 4 legendary
  fruit?: boolean; desc: string;
}

// Snacks are used to make friends; equips are worn (one per friend).
export const ITEMS: ItemDef[] = [
  { id: 'strawmilk', name: '딸기우유', kind: 'heal', a: 30, tier: 1, desc: 'HP 30% 회복' },
  { id: 'bananamilk', name: '바나나우유', kind: 'heal', a: 60, tier: 2, desc: 'HP 60% 회복' },
  { id: 'cocoa', name: '코코아 한 잔', kind: 'heal', a: 100, tier: 3, desc: 'HP 모두 회복' },
  { id: 'starcandy', name: '별사탕', kind: 'energy', a: 2, tier: 2, desc: '전투 중 에너지 +2' },
  { id: 'gummy', name: '곰젤리', kind: 'draw', a: 3, tier: 1, desc: '전투 중 카드 3장 뽑기' },
  { id: 'blanket', name: '솜털 이불', kind: 'block', a: 15, tier: 1, desc: '전투 중 방어막 +15' },
  { id: 'chilicandy', name: '고추 사탕', kind: 'str', a: 2, tier: 2, desc: '전투 중 힘 +2' },
  { id: 'bandage', name: '말랑 반창고', kind: 'cure', a: 0, tier: 1, desc: '나쁜 상태(화상·약화·취약) 모두 회복' },
  { id: 'feather', name: '깃털 부채', kind: 'revive', a: 50, tier: 3, desc: '쓰러진 친구를 HP 50%로 깨운다' },
  { id: 'rainbowbread', name: '무지개 빵', kind: 'level', a: 1, tier: 3, desc: '레벨 +1' },
  { id: 'honeyjar', name: '꿀단지', kind: 'exp', a: 400, tier: 2, desc: '경험치 +400' },
  // fruits
  { id: 'mallangberry', name: '말랑베리', kind: 'heal', a: 20, tier: 1, fruit: true, desc: 'HP 20% 회복' },
  { id: 'peach', name: '몽글복숭아', kind: 'heal', a: 50, tier: 2, fruit: true, desc: 'HP 50% 회복' },
  { id: 'tangerine', name: '톡톡귤', kind: 'energy', a: 1, tier: 1, fruit: true, desc: '전투 중 에너지 +1' },
  { id: 'grape', name: '반짝포도', kind: 'draw', a: 2, tier: 1, fruit: true, desc: '전투 중 카드 2장 뽑기' },
  { id: 'walnut', name: '단단호두', kind: 'block', a: 10, tier: 1, fruit: true, desc: '전투 중 방어막 +10' },
  { id: 'pepperfruit', name: '화끈열매', kind: 'str', a: 1, tier: 1, fruit: true, desc: '전투 중 힘 +1' },
  { id: 'sourbean', name: '새콤콩', kind: 'cure', a: 0, tier: 1, fruit: true, desc: '나쁜 상태 모두 회복' },
  { id: 'goldapple', name: '황금사과', kind: 'level', a: 1, tier: 4, fruit: true, desc: '레벨 +1' },
  // equips
  { id: 'earmuffs', name: '토끼 귀마개', kind: 'equip', a: 0, tier: 2, desc: '[장신구] 매 턴 시작 시 방어막 +4' },
  { id: 'clover', name: '네잎 클로버', kind: 'equip', a: 0, tier: 3, desc: '[장신구] 전투 첫 턴에 카드 +2장' },
  { id: 'crown', name: '작은 왕관', kind: 'equip', a: 0, tier: 3, desc: '[장신구] 공격 피해 +3' },
  { id: 'scarf', name: '따뜻한 목도리', kind: 'equip', a: 0, tier: 2, desc: '[장신구] 매 턴 끝에 HP 5% 회복' },
  { id: 'brooch', name: '별 브로치', kind: 'equip', a: 0, tier: 3, desc: '[장신구] 턴 시작 시 25% 확률로 에너지 +1' },
  { id: 'cactusglove', name: '선인장 장갑', kind: 'equip', a: 0, tier: 2, desc: '[장신구] 공격받을 때마다 가시 3' },
  { id: 'bell', name: '행운 방울', kind: 'equip', a: 0, tier: 2, desc: '[장신구] 얻는 경험치 1.5배' },
  { id: 'ribbon_fire', name: '불꽃 리본', kind: 'equip', a: 0, tier: 1, desc: '[장신구] 불꽃 카드 피해 +25%' },
  { id: 'ribbon_water', name: '물방울 리본', kind: 'equip', a: 0, tier: 1, desc: '[장신구] 물방울 카드 피해 +25%' },
  { id: 'ribbon_leaf', name: '새싹 리본', kind: 'equip', a: 0, tier: 1, desc: '[장신구] 새싹 카드 피해 +25%' },
  { id: 'ribbon_star', name: '별빛 리본', kind: 'equip', a: 0, tier: 1, desc: '[장신구] 별빛 카드 피해 +25%' },
  // snacks (making friends)
  { id: 'cookie', name: '버터 쿠키', kind: 'snack', a: 15, tier: 1, desc: '친구 사귀기 성공률 1.5배' },
  { id: 'macaron', name: '마카롱', kind: 'snack', a: 25, tier: 2, desc: '친구 사귀기 성공률 2.5배' },
  { id: 'rainbowcandy', name: '무지개 사탕', kind: 'snack', a: 1000, tier: 4, desc: '반드시 친구가 된다' },
];

export const TIER_WEIGHT = [0, 100, 40, 12, 3];
export const TIER_NAMES = ['', '흔함', '보통', '희귀', '전설'];

export interface ChapterDef {
  name: string; bg: string; minLv: number; maxLv: number; maxWild: number; wild: string[];
  boss: string; bossLv: number; bossHelpers: [string, number][]; badge: string;
}

export const CHAPTERS: ChapterDef[] = [
  { name: '솜사탕 숲', bg: 'forest', minLv: 3, maxLv: 10, maxWild: 1, wild: ['banditt', 'beoseogi', 'ipsaebeol', 'mochi', 'meokgu'], boss: 'songi', bossLv: 12, bossHelpers: [['beoseogi', 9]], badge: '분홍 별조각' },
  { name: '반딧불 동굴', bg: 'cave', minLv: 11, maxLv: 19, maxWild: 2, wild: ['banditt', 'seongnyang', 'ikkigom', 'byeolttong', 'meokgu', 'gungoma'], boss: 'kkomul', bossLv: 22, bossHelpers: [['banditt', 18]], badge: '보라 별조각' },
  { name: '조개 바닷가', bg: 'beach', minLv: 20, maxLv: 29, maxWild: 2, wild: ['haeparing', 'mulbang', 'jogaerong', 'somgureum', 'meokgu', 'mochi'], boss: 'dandansora', bossLv: 32, bossHelpers: [['jogaerong', 28]], badge: '파랑 별조각' },
  { name: '먹구름 성', bg: 'castle', minLv: 30, maxLv: 40, maxWild: 2, wild: ['meokgu', 'seongnyang', 'haeparing', 'ipsaebeol', 'gungoma', 'byeolttong', 'ikkigom'], boss: 'meokgureum', bossLv: 45, bossHelpers: [['meokgu', 40], ['meokgu', 40]], badge: '별사탕' },
];

export const STARTERS = ['bulssi', 'pongdang', 'saekong'];
export const LEGENDARY = ['haesaja', 'haneulgorae', 'supjigi'];

export const STORY = [
  '구름 위 작은 섬 몽글섬에는 밤마다 하늘을 밝히는 별사탕 등대가 있어요.',
  '어느 날 잿빛 먹구름 마녀가 등대의 별사탕을 훔쳐 가자, 섬의 색이 하나둘 사라지기 시작했어요.',
  '꼬마 친구들은 색을 되찾기 위해 솜사탕 숲과 반딧불 동굴, 조개 바닷가를 지나 먹구름 성으로 원정을 떠나요.',
];
export const ENDING = [
  '별사탕을 되찾자 등대에 다시 불이 켜지고, 몽글섬에 색이 돌아왔어요.',
  '먹구름 마녀는 사실 혼자인 게 외로웠을 뿐이었대요. 이제 마녀도 원정대의 친구가 되었답니다.',
];
