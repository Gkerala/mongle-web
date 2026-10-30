// "?" node events and the befriending encounter. All stories are original to 몽글몽글 원정대.
import { type FriendDef, type ItemDef, LEGENDARY } from './content.ts';
import { CARDS, I, F, card, upgradeKey } from './data.ts';
import { Enemy } from './mon.ts';
import { type LevelUp, type Player, type Run, expTotal, gainExp, itemReward, learn, wildLevel } from './game.ts';
import { BALANCE } from './balance.ts';
import type { Rng } from './rng.ts';

// What a choice did. The UI shows text, then starts a battle / befriending / level-up flow if set.
export interface EventResult {
  text: string;
  battle?: Enemy[];
  trainer?: string;
  bonusItem?: string;     // added to the bag after winning the battle
  friend?: FriendDef;     // befriending encounter (a gift when guaranteed)
  friendLevel?: number;
  guaranteed?: boolean;
  levelUp?: LevelUp;      // for the player's lead
  removeCard?: boolean;   // open the deck to remove one card
}

export interface EventChoice { label: string; enabled?: (p: Player) => boolean; run: (r: Run, p: Player, g: Rng) => EventResult }
export interface GameEvent { title: string; text: string; icon?: string; iconItem?: string; minChapter?: number; maxChapter?: number; choices: EventChoice[] }

const leave = (label = '그냥 지나간다'): EventChoice => ({ label, run: () => ({ text: '조용히 발걸음을 옮겼다.' }) });

function gain(p: Player, ids: string[]) {
  for (const id of ids) p.addItem(id);
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, n]) => I(id).name + (n > 1 ? ` ×${n}` : '')).join(', ');
}

const random = (g: Rng, n: number, filter?: (i: ItemDef) => boolean) => itemReward(g, n, filter).map(i => i.id);
const lv = (r: Run, g: Rng, bonus = 0) => wildLevel(r.ch, r.row, g) + bonus;

export const EVENTS: GameEvent[] = [
  {
    title: '길 잃은 아기새', icon: 'byeolttong', text: '둥지에서 떨어진 아기새가 삐약삐약 울고 있다.\n둥지는 높은 가지 위에 있다.',
    choices: [
      {
        label: '둥지로 데려다준다 (선두 HP 10% 감소, 보답을 받는다)', enabled: p => p.lead.mon.hp > 0,
        run: (r, p, g) => {
          const m = p.lead.mon;
          m.hp = Math.max(1, m.hp - Math.floor(m.maxHp / 10));
          return { text: `나뭇가지에 긁혔지만 아기새를 무사히 데려다주었다.\n엄마새가 고맙다며 ${gain(p, random(g, 2, i => !!i.fruit))}을(를) 주었다!` };
        },
      },
      leave('멀리서 응원만 한다'),
    ],
  },
  {
    title: '수상한 버섯', iconItem: 'sourbean', text: '알록달록한 버섯이 "나를 먹어 줘"라고 쓰인 팻말 옆에 자라 있다.',
    choices: [
      {
        label: '선두가 한 입 먹어 본다 (50%: 레벨 +1 / 50%: HP 25% 감소)', enabled: p => p.lead.mon.hp > 0,
        run: (r, p, g) => {
          const m = p.lead;
          if (g.int(2) === 0) {
            const l = gainExp(m, expTotal(m.mon.level + 1) - m.exp);
            return { text: `몸이 뜨끈뜨끈해지며 힘이 솟는다! (Lv.${l.from} → Lv.${l.to})`, levelUp: l };
          }
          m.mon.hp = Math.max(1, m.mon.hp - Math.floor(m.mon.maxHp / 4));
          return { text: '으악, 너무 쓰다! 배가 살살 아프다...' };
        },
      },
      leave('팻말을 믿지 않는다'),
    ],
  },
  {
    title: '소원 우물', iconItem: 'starcandy', text: '바닥이 반짝이는 우물이 있다.\n무언가를 던지면 더 좋은 것으로 바꿔 준다는 소문이 있다.',
    choices: [
      {
        label: '도구 하나를 던진다 (더 희귀한 도구로 바뀐다)', enabled: p => Object.keys(p.bag).length > 0,
        run: (r, p, g) => {
          const id = g.pick(Object.keys(p.bag));
          p.take(id);
          const better = random(g, 1, i => i.tier > I(id).tier || i.tier >= 3);
          return { text: `${I(id).name}을(를) 던지자 우물이 반짝였다!\n${gain(p, better)}이(가) 떠올랐다!` };
        },
      },
      leave(),
    ],
  },
  {
    title: '꿀벌 마을', icon: 'ipsaebeol', text: '잎새벌들이 꿀단지를 지키고 있다.\n"꿀이 필요하면 실력을 보여 줘!"',
    choices: [
      {
        label: '겨뤄 본다 (이기면 꿀단지)',
        run: (r, p, g) => ({ text: '"좋아, 덤벼!"', trainer: '잎새벌 경비대', bonusItem: 'honeyjar', battle: [0, 1].map(() => new Enemy(F('ipsaebeol'), lv(r, g, 1), BALANCE.enemyHpScale)) }),
      },
      leave('공손히 인사하고 지나간다'),
    ],
  },
  {
    title: '별똥별', iconItem: 'starcandy', text: '밤하늘에 별똥별이 떨어진다!\n얼른 소원을 빌자.',
    choices: [
      {
        label: '더 강해지게 해 주세요 (선두 레벨 +1)', enabled: p => p.lead.mon.hp > 0,
        run: (r, p) => { const m = p.lead; const l = gainExp(m, expTotal(m.mon.level + 1) - m.exp); return { text: `몸에서 별빛이 반짝인다! (Lv.${l.from} → Lv.${l.to})`, levelUp: l }; },
      },
      {
        label: '기술이 좋아지게 해 주세요 (선두 카드 2장 강화)',
        run: (r, p, g) => {
          const deck = p.lead.deck;
          const idx = g.shuffle(deck.map((k, i) => i).filter(i => !deck[i].endsWith('+'))).slice(0, 2);
          for (const i of idx) deck[i] = upgradeKey(deck[i]);
          return { text: idx.length ? `${idx.map(i => card(deck[i]).name).join(', ')}이(가) 강화되었다!` : '이미 모든 카드가 강화되어 있다!' };
        },
      },
      { label: '예쁜 장신구를 주세요', run: (r, p, g) => ({ text: `하늘에서 ${gain(p, random(g, 1, i => i.kind === 'equip'))}이(가) 떨어졌다!` }) },
    ],
  },
  {
    title: '먹구름 졸개들', icon: 'meokgu', text: '먹구름 졸개들이 이슬비를 뿌리며 길을 막았다!\n"여기서부턴 못 지나간다구!"',
    choices: [
      {
        label: '싸운다 (이기면 도구 1개 추가)',
        run: (r, p, g) => ({ text: '"덤벼라, 몽글몽글 원정대!"', trainer: '먹구름 졸개들', bonusItem: random(g, 1, i => i.tier >= 2)[0], battle: [0, 1].map(() => new Enemy(F('meokgu'), lv(r, g, 2), BALANCE.enemyHpScale)) }),
      },
      {
        label: '도망친다 (가방의 도구 1개를 흘린다)',
        run: (r, p, g) => {
          const ids = Object.keys(p.bag);
          if (!ids.length) return { text: '빈손이라 졸개들도 그냥 보내줬다.' };
          const id = g.pick(ids);
          p.take(id);
          return { text: `허둥지둥 달아나다 ${I(id).name}을(를) 떨어뜨렸다...` };
        },
      },
    ],
  },
  {
    title: '낡은 그림책', iconItem: 'rainbowbread', text: '나무 그루터기 위에 그림책 한 권이 놓여 있다.\n펼치자 그림 속 친구가 기술을 가르쳐 주겠다고 한다.',
    choices: [
      {
        label: '배운다 (선두 속성의 카드 1장을 덱에 추가)',
        run: (r, p, g) => {
          const m = p.lead;
          const pool = CARDS.filter(c => c.el === m.mon.el && !['sporecloud', 'capslam', 'yarnwrap', 'spinbite', 'shellguard', 'clawcrush', 'gloomrain', 'thunder', 'darkveil'].includes(c.id));
          const c = g.pick(pool);
          learn(m, c.id);
          m.deck.push(c.id);
          return { text: `${m.mon.name}은(는) ${c.name}을(를) 배웠다! (덱에 추가)` };
        },
      },
      leave('책을 덮는다'),
    ],
  },
  {
    title: '따끈한 샘', iconItem: 'cocoa', text: '김이 모락모락 나는 작은 샘을 발견했다.',
    choices: [
      {
        label: '발을 담근다 (파티 HP 35% 회복)',
        run: (r, p) => { for (const m of p.party) if (m.mon.hp > 0) m.mon.hp = Math.min(m.mon.maxHp, m.mon.hp + Math.floor(m.mon.maxHp * 0.35)); return { text: '발가락까지 따끈따끈해졌다!' }; },
      },
      { label: '샘가의 열매를 딴다 (말랑베리 2개)', run: (r, p) => ({ text: `샘 옆 덤불에서 ${gain(p, ['mallangberry', 'mallangberry'])}을(를) 땄다!` }) },
    ],
  },
  {
    title: '할머니의 빵집', iconItem: 'rainbowbread', text: '숲속 빵집 할머니가 손짓한다.\n"먼 길 가느라 배고프지? 하나 골라 가렴."',
    choices: [
      { label: '무지개 빵을 받는다', run: (r, p) => ({ text: `${gain(p, ['rainbowbread'])}을(를) 받았다! 고소한 냄새가 난다.` }) },
      { label: '쿠키 봉지를 받는다 (버터 쿠키 3개)', run: (r, p) => ({ text: `${gain(p, ['cookie', 'cookie', 'cookie'])}을(를) 받았다! 새 친구에게 주면 좋아할 것 같다.` }) },
    ],
  },
  {
    title: '장난꾸러기 여우', icon: 'bulssi', text: '꼬리가 아홉 갈래인 여우가 히죽 웃는다.\n"카드 한 장만 줘 봐. 재밌는 걸 보여 줄게."',
    choices: [
      { label: '카드 한 장을 버린다 (덱에서 1장 제거)', enabled: p => p.lead.deck.length > 5, run: () => ({ text: '여우가 카드를 입에 물고 사라졌다.\n덱이 조금 가벼워졌다.', removeCard: true }) },
      {
        label: '카드를 맡긴다 (무작위 카드 1장 강화)',
        run: (r, p, g) => {
          const deck = p.lead.deck;
          const i = g.pick(deck.map((k, i) => i).filter(i => !deck[i].endsWith('+')));
          if (i === undefined) return { text: '여우가 심심하다며 가 버렸다.' };
          deck[i] = upgradeKey(deck[i]);
          return { text: `여우가 꼬리로 톡 치자 ${card(deck[i]).name}이(가) 반짝였다!` };
        },
      },
      leave('거절한다'),
    ],
  },
  {
    title: '반짝 조개', icon: 'jogaerong', minChapter: 2, text: '모래 속에서 커다란 조개가 반짝이고 있다.',
    choices: [
      {
        label: '열어 본다 (50%: 도구 2개 / 50%: 선두 HP 20% 감소)', enabled: p => p.lead.mon.hp > 0,
        run: (r, p, g) => {
          if (g.int(2) === 0) return { text: `조개 속에서 ${gain(p, random(g, 2))}이(가) 나왔다!` };
          const m = p.lead.mon;
          m.hp = Math.max(1, m.hp - Math.floor(m.maxHp / 5));
          return { text: '조개가 확 닫히며 손가락을 꽉 물었다!' };
        },
      },
      leave(),
    ],
  },
  {
    title: '꿈꾸는 솜구름', icon: 'somgureum', minChapter: 1, text: '하늘에서 내려온 솜구름이 꾸벅꾸벅 졸고 있다.\n깨워서 같이 가자고 해 볼까?',
    choices: [
      { label: '살살 깨운다 (솜구름이 친구가 된다)', run: (r, p, g) => ({ text: '솜구름이 눈을 비비며 "같이 가도 돼?" 하고 묻는다!', friend: F('somgureum'), friendLevel: lv(r, g), guaranteed: true }) },
      leave('푹 자게 둔다'),
    ],
  },
];

export const pickEvent = (r: Run, g: Rng) => g.pick(EVENTS.filter(e => r.chapter >= (e.minChapter ?? 0) && r.chapter <= (e.maxChapter ?? 99)));

// Befriending: offer snacks (join chance), play together (more likely to join but may wander off),
// or sing (calmer, less likely to leave). Small cookies are free each time.
export class Befriend {
  def: FriendDef;
  level: number;
  mood = 0; calm = 0; turn = 1;
  freeCookies = BALANCE.freeSnacks;
  joined = false; left = false;
  last = '';

  constructor(def: FriendDef, level: number) { this.def = def; this.level = level; }

  private get base() { return [0, 0.5, 0.36, 0.07][this.def.rarity] * (1 - Math.min(0.3, this.level / 150)); }
  chance(snack: string | null) {
    const mult = snack === null ? 1 : snack === 'rainbowcandy' ? 100 : I(snack).a / 10;
    return Math.min(1, this.base * mult * 1.5 ** this.mood * 0.85 ** this.calm);
  }
  get leaveChance() { return Math.max(0.03, Math.min(0.7, (0.12 + this.def.rarity * 0.06) * 1.6 ** this.mood * 0.5 ** this.calm)); }

  giveSnack(snack: string | null, p: Player, g: Rng) {
    if (snack === null) this.freeCookies--; else p.take(snack);
    if (g.next() < this.chance(snack)) { this.joined = true; this.last = `${this.def.name}이(가) 맛있게 먹고 꼬리를 흔든다!\n친구가 되었다!`; return; }
    this.last = `${this.def.name}이(가) 간식을 먹었지만 아직 낯을 가린다...`;
    this.after(g);
  }
  play(g: Rng) { this.mood++; this.last = `${this.def.name}와(과) 신나게 뛰어놀았다! 기분이 좋아 보인다.`; this.after(g); }
  sing(g: Rng) { this.calm++; this.last = `노래를 불러 주자 ${this.def.name}이(가) 조용히 귀를 기울인다.`; this.after(g); }

  private after(g: Rng) {
    this.turn++;
    if (g.next() < this.leaveChance) { this.left = true; this.last += `\n${this.def.name}은(는) 수줍게 숲속으로 돌아갔다...`; }
  }
}

export const isLegendary = (def: FriendDef) => LEGENDARY.includes(def.id);
