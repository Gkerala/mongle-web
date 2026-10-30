// Run progression: chapter maps, players (party + bag), levels/EXP/growth, rewards, saves.
// Multiplayer-ready: a Run holds 1-4 players who share the map; each has their own party of up to 3 and bag.
import { type ChapterDef, type FriendDef, type ItemDef, CHAPTERS, ITEMS, LEGENDARY, TIER_WEIGHT } from './content.ts';
import { type Card, F, I, card, learnedAt, learnedBy } from './data.ts';
import { type Member, Enemy, Mon } from './mon.ts';
import type { Battle } from './battle.ts';
import { BALANCE } from './balance.ts';
import { Rng } from './rng.ts';

export const NODE = { Battle: 0, Unknown: 1, Rest: 2, Friend: 3, Boss: 4 } as const;
export interface MapNode { row: number; col: number; kind: number; next: MapNode[] }
export const ROWS = 6, COLS = 5, PATHS = 4;

// Slay the Spire style map: a few paths climb from row 0 to the last row moving at most one column per row.
// Row 0 is always a battle, the last row always a rest, and every last-row node leads to the boss.
export function generateMap(seed: number): MapNode[] {
  const rng = new Rng(seed);
  const grid: (MapNode | undefined)[][] = Array.from({ length: ROWS }, () => []);
  const at = (r: number, c: number) => (grid[r][c] ??= { row: r, col: c, kind: NODE.Battle, next: [] });
  const starts = [...rng.shuffle([0, 1, 2, 3, 4]).slice(0, PATHS - 1), rng.int(COLS)];
  for (let c of starts) {
    for (let r = 0; r + 1 < ROWS; r++) {
      const nc = Math.max(0, Math.min(COLS - 1, c + rng.range(-1, 2)));
      const from = at(r, c), to = at(r + 1, nc);
      if (!from.next.includes(to)) from.next.push(to);
      c = nc;
    }
  }
  const nodes = grid.flatMap(row => row.filter((n): n is MapNode => !!n)).sort((a, b) => a.row - b.row || a.col - b.col);
  for (const n of nodes) {
    const roll = rng.int(100);
    n.kind = n.row === 0 ? NODE.Battle : n.row === ROWS - 1 ? NODE.Rest
      : roll < 45 ? NODE.Battle : roll < 70 ? NODE.Unknown : roll < 85 ? NODE.Friend
      : n.row === ROWS - 2 ? NODE.Battle : NODE.Rest; // no two rests in a row
  }
  const boss: MapNode = { row: ROWS, col: Math.floor(COLS / 2), kind: NODE.Boss, next: [] };
  for (const n of nodes) if (n.row === ROWS - 1) n.next.push(boss);
  return [...nodes, boss];
}

// Wild levels rise across the chapter's rows.
export function wildLevel(ch: ChapterDef, row: number, rng: Rng) {
  const lv = ch.minLv + Math.floor(((ch.maxLv - ch.minLv) * Math.min(row, ROWS - 1)) / (ROWS - 1));
  return Math.max(2, lv + rng.range(-1, 2));
}

export function wildTeam(ch: ChapterDef, row: number, rng: Rng, players = 1): Enemy[] {
  const count = Math.min(3, 1 + (ch.maxWild > 1 && rng.int(10) < 4 ? 1 : 0) + Math.floor((players - 1) / 2));
  return Array.from({ length: count }, () => new Enemy(F(rng.pick(ch.wild)), wildLevel(ch, row, rng), BALANCE.enemyHpScale));
}

export const bossTeam = (ch: ChapterDef) =>
  [new Enemy(F(ch.boss), ch.bossLv, BALANCE.enemyHpScale), ...ch.bossHelpers.map(([id, lv]) => new Enemy(F(id), lv, BALANCE.enemyHpScale))];

// Friend node: one offer per player, all different, from the chapter's theme; rarely a legendary friend.
export function friendOffers(ch: ChapterDef, row: number, rng: Rng, count: number): { def: FriendDef; level: number }[] {
  const theme = rng.shuffle(ch.wild.filter(id => F(id).rarity > 0));
  return Array.from({ length: count }, (_, i) =>
    rng.next() < BALANCE.legendChance
      ? { def: F(rng.pick(LEGENDARY)), level: ch.maxLv + 3 }
      : { def: F(theme[i % theme.length]), level: wildLevel(ch, row, rng) });
}

// Every item has its own weight: its tier's weight times a fixed per-item factor.
const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
export const itemWeight = (it: ItemDef) => TIER_WEIGHT[it.tier] * (1 + (hash(it.id) % 1000) / 2500);
const TOTAL_WEIGHT = ITEMS.reduce((s, i) => s + itemWeight(i), 0);
export const dropChance = (it: ItemDef) => itemWeight(it) / TOTAL_WEIGHT;

export function itemReward(rng: Rng, n: number, filter: (i: ItemDef) => boolean = () => true): ItemDef[] {
  const pool = ITEMS.filter(filter);
  const picked: ItemDef[] = [];
  while (picked.length < n && pool.length) {
    let r = rng.next() * pool.reduce((s, i) => s + itemWeight(i), 0);
    const idx = pool.findIndex(i => (r -= itemWeight(i)) < 0);
    picked.push(pool.splice(idx < 0 ? pool.length - 1 : idx, 1)[0]);
  }
  return picked;
}

// ---------- levels ----------

export const expTotal = (level: number) => (BALANCE.expPerLevel * level * (level - 1)) / 2;
export const expGain = (foe: Mon) => Math.floor(foe.level * BALANCE.expPerEnemyLevel * (foe.def.boss ? 2 : 1));

export interface LevelUp { from: number; to: number; exp: number; learned: Card[]; growTo: FriendDef | null }

export function newMember(def: FriendDef, level: number, starter = false): Member {
  const mon = new Mon(def, level, BALANCE.playerHpScale);
  const known = learnedBy(def, level);
  const deck = starter
    ? ['bump', 'bump', 'bump', 'bump', 'fluff', 'fluff', 'fluff', 'fluff', known[0], known[0], ...known.slice(1, 2)]
    : ['bump', 'bump', 'bump', 'fluff', 'fluff', 'fluff', known[0], ...known.slice(-3)];
  return { mon, exp: expTotal(level), deck, known: [...new Set(known)], participated: false };
}

// Learned cards always join the reward pool; adding the card to the deck is the player's choice.
export function learn(m: Member, id: string, into?: Card[]) {
  if (m.known.includes(id)) return;
  m.known.push(id);
  into?.push(card(id));
}

export function gainExp(m: Member, amount: number): LevelUp {
  const p = m.mon;
  const r: LevelUp = { from: p.level, to: p.level, exp: amount, learned: [], growTo: null };
  m.exp += amount;
  while (p.level < 60 && m.exp >= expTotal(p.level + 1)) {
    p.level++;
    p.recalc();
    for (const id of learnedAt(p.def, p.level)) learn(m, id, r.learned);
  }
  r.to = p.level;
  if (p.def.grow && p.level >= p.def.grow[0]) r.growTo = F(p.def.grow[1]);
  return r;
}

export function grow(m: Member, to: FriendDef) {
  m.mon.def = to;
  m.mon.recalc();
}

export class Player {
  name: string;
  starter: string;
  party: Member[] = [];
  bag: Record<string, number> = {};

  constructor(name: string, starter: string) { this.name = name; this.starter = starter; }

  get lead() { return this.party[0]; }

  addItem(id: string, n = 1) { this.bag[id] = (this.bag[id] ?? 0) + n; }

  take(id: string) {
    if (!this.bag[id]) return false;
    if (--this.bag[id] === 0) delete this.bag[id];
    return true;
  }

  // A new friend keeps its level. With a full party, `replace` says goodbye to make room.
  addFriend(def: FriendDef, level: number, replace: Member | null = null) {
    const m = newMember(def, level);
    if (replace) this.party[this.party.indexOf(replace)] = m;
    else this.party.push(m);
    return m;
  }

  unequip(m: Member) {
    if (!m.mon.equip) return;
    this.addItem(m.mon.equip);
    m.mon.equip = null;
  }

  // Uses a bag item outside battle. Returns a message (and level-up to play), or null if it would have no effect.
  useOutside(id: string, m: Member): { msg: string; lvl?: LevelUp } | null {
    const it = I(id), p = m.mon;
    let res: { msg: string; lvl?: LevelUp } | null = null;
    switch (it.kind) {
      case 'heal':
        if (p.hp <= 0 || p.hp >= p.maxHp) return null;
        p.hp = Math.min(p.maxHp, p.hp + Math.floor((p.maxHp * it.a) / 100));
        res = { msg: `${p.name}의 HP가 회복되었다!` };
        break;
      case 'revive':
        if (p.hp > 0) return null;
        p.hp = Math.floor((p.maxHp * it.a) / 100);
        res = { msg: `${p.name}이(가) 기운을 차렸다!` };
        break;
      case 'level':
        if (p.hp <= 0 || p.level >= 60) return null;
        res = { msg: '', lvl: gainExp(m, expTotal(p.level + 1) - m.exp) };
        res.msg = `${p.name}의 레벨이 ${p.level}(으)로 올랐다!`;
        break;
      case 'exp':
        if (p.hp <= 0 || p.level >= 60) return null;
        res = { msg: `${p.name}은(는) 경험치 ${it.a}을(를) 얻었다!`, lvl: gainExp(m, it.a) };
        break;
      case 'equip':
        if (p.equip) this.addItem(p.equip);
        p.equip = id;
        res = { msg: `${p.name}에게 ${it.name}을(를) 달아 주었다` };
        break;
      default:
        return null; // battle-only items and snacks
    }
    this.take(id);
    return res;
  }

  // Everyone conscious gets full EXP from friends who fought, half if they waited (Lucky Bell: x1.5).
  awardExp(b: Battle): { m: Member; r: LevelUp }[] {
    const total = b.all.filter(e => e.dead).reduce((s, e) => s + expGain(e), 0);
    return this.party.filter(m => m.mon.hp > 0).map(m => {
      let gain = total * (m.participated ? 1 : 0.5);
      if (m.mon.equip === 'bell') gain *= 1.5;
      return { m, r: gainExp(m, Math.floor(gain)) };
    });
  }

  // Card reward for the lead: three cards it knows (its level decides the pool), favouring its own element.
  cardReward(rng: Rng): Card[] {
    const lead = this.lead;
    return lead.known.map(id => ({ c: card(id), w: rng.next() * (card(id).el === lead.mon.el ? 2 : 1) }))
      .sort((a, b) => b.w - a.w).slice(0, 3).map(x => x.c);
  }

  healAfterWin() {
    for (const m of this.party) if (m.mon.hp > 0) m.mon.hp = Math.min(m.mon.maxHp, m.mon.hp + Math.floor(m.mon.maxHp * BALANCE.healAfterWin));
  }

  // Rest node: everyone (fainted included) recovers part of their HP.
  rest() {
    for (const m of this.party) m.mon.hp = Math.min(m.mon.maxHp, Math.max(m.mon.hp, 0) + Math.floor(m.mon.maxHp * BALANCE.restHeal));
  }
}

export class Run {
  players: Player[];
  chapter = 0;
  mapSeed: number;
  path: [number, number][] = [];
  rng: Rng;
  private mapCache: MapNode[] | null = null;

  constructor(players: Player[], seed: number) {
    this.players = players;
    this.rng = new Rng(seed);
    this.mapSeed = this.rng.int(2 ** 31);
  }

  static start(starters: string[], seed: number): Run {
    const run = new Run(starters.map((s, i) => new Player(`플레이어 ${i + 1}`, s)), seed);
    for (const p of run.players) {
      p.party.push(newMember(F(p.starter), 5, true));
      p.addItem('strawmilk', 2);
      p.addItem('cookie', 2);
    }
    return run;
  }

  get map() { return (this.mapCache ??= generateMap(this.mapSeed)); }
  get current(): MapNode | null {
    const last = this.path[this.path.length - 1];
    return last ? this.map.find(n => n.row === last[0] && n.col === last[1])! : null;
  }
  get choices(): MapNode[] { return this.current ? this.current.next : this.map.filter(n => n.row === 0); }
  get finished() { return this.chapter >= CHAPTERS.length; }
  get ch() { return CHAPTERS[Math.min(this.chapter, CHAPTERS.length - 1)]; }
  get row() { const c = this.current; return c ? Math.min(c.row, ROWS - 1) : 0; }

  enter(n: MapNode) { this.path.push([n.row, n.col]); }

  // Beating the boss opens the next chapter's map.
  complete(n: MapNode) {
    if (n.kind !== NODE.Boss) return;
    this.chapter++;
    this.mapSeed = this.rng.int(2 ** 31);
    this.mapCache = null;
    this.path = [];
  }

  // ---------- save ----------

  toJSON() {
    return {
      version: 1, chapter: this.chapter, mapSeed: this.mapSeed, path: this.path, rng: this.rng.state,
      players: this.players.map(p => ({
        name: p.name, starter: p.starter, bag: p.bag,
        party: p.party.map(m => ({ id: m.mon.def.id, level: m.mon.level, exp: m.exp, hp: m.mon.hp, equip: m.mon.equip, deck: m.deck, known: m.known })),
      })),
    };
  }

  static fromJSON(s: ReturnType<Run['toJSON']>): Run {
    const run = new Run(s.players.map(p => {
      const pl = new Player(p.name, p.starter);
      pl.bag = { ...p.bag };
      pl.party = p.party.map(ms => {
        const mon = new Mon(F(ms.id), ms.level, BALANCE.playerHpScale);
        mon.equip = ms.equip;
        mon.hp = Math.max(0, Math.min(mon.maxHp, ms.hp));
        return { mon, exp: ms.exp, deck: [...ms.deck], known: [...ms.known], participated: false };
      });
      return pl;
    }), 0);
    run.chapter = s.chapter;
    run.mapSeed = s.mapSeed;
    run.path = s.path.map(([r, c]) => [r, c] as [number, number]);
    run.rng.state = s.rng;
    return run;
  }
}
