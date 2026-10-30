// Screen flow and session state. Components read G and call these actions.
import { useEffect, useState } from 'preact/hooks';
import type { FriendDef, ItemDef } from '../core/content.ts';
import { type Card, F } from '../core/data.ts';
import type { Enemy, Member } from '../core/mon.ts';
import { Battle } from '../core/battle.ts';
import { type EventResult, type GameEvent, Befriend, pickEvent } from '../core/events.ts';
import { type LevelUp, type MapNode, NODE, Run, bossTeam, friendOffers, grow, itemReward, wildTeam } from '../core/game.ts';

export type Screen = 'title' | 'story' | 'settings' | 'starter' | 'map' | 'battle' | 'result' | 'learn' | 'growth' | 'reward' | 'itemReward'
  | 'bag' | 'rest' | 'deck' | 'event' | 'eventResult' | 'friend' | 'join' | 'gameOver' | 'victory' | 'book';

// One queued post-battle / post-item event: a card to decide on, or a growth to play.
export interface Step { m: Member; learn?: Card; grow?: FriendDef }

const SAVE_KEY = 'mongle-save';
const SETTINGS_KEY = 'mongle-settings';

function loadSettings() {
  try { return { speed: 1, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }; } catch { return { speed: 1 }; }
}

export const G = {
  screen: 'title' as Screen,
  screenAt: 0,
  settingsBack: 'title' as Screen,
  settings: loadSettings() as { speed: number },
  confirmNew: false,
  run: null as Run | null,
  node: null as MapNode | null,
  sel: 0,
  // battle
  battle: null as Battle | null,
  battleBonus: null as string | null,
  busy: false,
  acting: null as Enemy | null,
  overlay: 'none' as 'none' | 'bag' | 'switch',
  // after battle
  pending: [] as Step[],
  afterPending: () => {},
  results: [] as { m: Member; r: LevelUp }[],
  growFrom: null as FriendDef | null,
  reward: [] as Card[],
  itemReward: [] as ItemDef[],
  // events / befriending
  ev: null as GameEvent | null,
  evResult: null as EventResult | null,
  bf: null as Befriend | null,
  snackAt: 0,
  // bag / deck
  bagTab: 0,
  bagSel: null as string | null,
  deckMode: 'view' as 'view' | 'remove' | 'upgrade',
  deckBack: 'map' as Screen,
  toast: '',
  toastAt: 0,
};

// ---------- tiny store: components re-render on refresh() ----------
const listeners = new Set<() => void>();
export function refresh() { for (const l of listeners) l(); }
export function useGame() {
  const [, set] = useState(0);
  useEffect(() => {
    const l = () => set(v => v + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return G;
}

export const me = () => G.run!.players[0]; // local player (multiplayer will map this to the signed-in player)
export const sel = () => me().party[Math.min(G.sel, me().party.length - 1)];
export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms / G.settings.speed));

export function go(s: Screen) { G.screen = s; G.screenAt = performance.now(); refresh(); }
export function toast(msg: string) { G.toast = msg; G.toastAt = performance.now(); refresh(); setTimeout(refresh, 2600); }
export function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(G.settings)); } catch { /* storage blocked */ } }

// ---------- save / load ----------
export function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.run!.toJSON())); } catch { /* storage blocked */ } }
export function readSave(): Run | null {
  try { const s = localStorage.getItem(SAVE_KEY); return s ? Run.fromJSON(JSON.parse(s)) : null; } catch { return null; }
}
export function deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* storage blocked */ } }

export function toTitle() { G.battle = null; G.busy = false; G.confirmNew = false; go('title'); }
export function loadGame() { G.run = readSave(); G.sel = 0; if (G.run) go('map'); }
export function newGame(starter: string) {
  G.run = Run.start([starter], (Math.random() * 2 ** 31) | 0);
  G.sel = 0;
  save();
  go('map');
}

// ---------- map flow ----------
export function startNode(n: MapNode) {
  const run = G.run!, p = me();
  if (p.party.every(m => m.mon.hp <= 0) && (n.kind === NODE.Battle || n.kind === NODE.Boss)) { toast('싸울 수 있는 친구가 없어요!'); return; }
  G.node = n;
  run.enter(n);
  if (n.kind === NODE.Battle) startBattle(wildTeam(run.ch, n.row, run.rng), null, null);
  else if (n.kind === NODE.Boss) startBattle(bossTeam(run.ch), F(run.ch.boss).name, null);
  else if (n.kind === NODE.Rest) go('rest');
  else if (n.kind === NODE.Friend) { const [o] = friendOffers(run.ch, n.row, run.rng, 1); startFriend(o.def, o.level, false); }
  else { G.ev = pickEvent(run, run.rng); go('event'); }
}

export function startBattle(team: Enemy[], trainer: string | null, bonus: string | null) {
  if (me().party.every(m => m.mon.hp <= 0)) { go('gameOver'); return; }
  G.battle = new Battle(G.run!.players.map(p => p.party), team, team.length, trainer, G.run!.rng);
  G.battleBonus = bonus;
  G.busy = false; G.acting = null; G.overlay = 'none';
  go('battle');
}

export function startFriend(def: FriendDef, level: number, guaranteed: boolean) {
  G.bf = new Befriend(def, level);
  G.bf.joined = guaranteed;
  G.snackAt = 0;
  go('friend');
}

export function finishNode() {
  const run = G.run!;
  run.complete(G.node!);
  if (run.finished) { deleteSave(); go('victory'); return; }
  save();
  go('map');
}

export function afterWin() {
  const p = me();
  G.results = p.awardExp(G.battle!);
  p.healAfterWin();
  G.pending = [];
  for (const { m, r } of G.results) queueLevelUp(m, r);
  G.afterPending = () => { G.reward = p.cardReward(G.run!.rng); go('reward'); };
  go('result');
}

export function queueLevelUp(m: Member, r: LevelUp | undefined) {
  if (!r) return;
  G.pending.push(...r.learned.map(c => ({ m, learn: c })));
  if (r.growTo) G.pending.push({ m, grow: r.growTo });
}

export function runPending() {
  if (!G.pending.length) { G.afterPending(); return; }
  const s = G.pending[0];
  if (s.learn) { go('learn'); return; }
  G.growFrom = s.m.mon.def;
  go('growth');
}

// Called when the growth animation has finished; a big level jump can chain into the next form.
export function applyGrowth() {
  const s = G.pending[0];
  if (s.m.mon.def === s.grow) return;
  grow(s.m, s.grow!);
  const g = s.grow!.grow;
  if (g && s.m.mon.level >= g[0]) G.pending.splice(1, 0, { m: s.m, grow: F(g[1]) });
  refresh();
}

export function toItemReward() { G.itemReward = itemReward(G.run!.rng, 3); go('itemReward'); }

// ---------- battle actions (local player = side 0) ----------
export function endTurn() {
  const b = G.battle!;
  if (G.busy || b.over || b.needSwitch(b.sides[0])) return;
  void enemyPhase();
}

async function enemyPhase() {
  const b = G.battle!;
  G.busy = true;
  G.overlay = 'none';
  b.endPlayerTurn();
  refresh();
  await sleep(350);
  for (const e of [...b.enemies]) {
    if (b.over || b.sides.every(s => s.mon.dead) || G.battle !== b) break;
    if (e.dead) continue;
    G.acting = e; refresh();
    await sleep(300);
    b.enemyAct(e);
    G.acting = null; refresh();
    await sleep(650);
  }
  while (G.battle === b && b.needSwitch(b.sides[0])) await sleep(100); // player picks the next friend
  if (G.battle !== b) return;
  if (!b.over) b.startPlayerTurn();
  G.busy = false;
  refresh();
}
