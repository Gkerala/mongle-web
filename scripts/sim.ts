// Rule self-checks + headless full-run simulation with a simple bot. Run: npm test  (or: node scripts/sim.ts 60)
import { CHAPTERS, FRIENDS, ITEMS, STARTERS, elementMult } from '../src/core/content.ts';
import { F, I, card, needsTarget } from '../src/core/data.ts';
import { Battle, calcDamage } from '../src/core/battle.ts';
import { Mon } from '../src/core/mon.ts';
import { Befriend, pickEvent } from '../src/core/events.ts';
import { NODE, ROWS, Run, bossTeam, friendOffers, generateMap, grow, itemReward, wildTeam, type LevelUp, type Player } from '../src/core/game.ts';
import { BALANCE } from '../src/core/balance.ts';
import { Rng } from '../src/core/rng.ts';
import type { Enemy, Member } from '../src/core/mon.ts';

declare const process: { argv: string[] };
function check(ok: boolean, what: string) { if (!ok) throw new Error('FAIL: ' + what); }

// ---------- rules ----------
check(elementMult('fire', 'leaf') === 1.5 && elementMult('leaf', 'fire') === 0.75 && elementMult('star', 'fire') === 1, 'element triangle');
for (const f of FRIENDS) for (const id of f.learn) check(!!card(id), `${f.id} learns unknown card ${id}`);
for (const f of FRIENDS) if (f.grow) check(!!F(f.grow[1]), `${f.id} grows into ${f.grow[1]}`);
for (const ch of CHAPTERS) for (const id of [...ch.wild, ch.boss]) check(!!F(id), `chapter friend ${id}`);
check(card('bump+').dmg === 10 && card('bump+').name.endsWith('+'), 'upgrade');
const fox = new Mon(F('bulssi'), 5, 1), leafy = new Mon(F('saekong'), 5, 1);
check(calcDamage(fox, leafy, card('spark')) > calcDamage(fox, leafy, card('bump')), 'element + same-element bonus');
for (let s = 0; s < 50; s++) {
  const map = generateMap(s);
  check(map.filter(n => n.row === 0).every(n => n.kind === NODE.Battle) && map.filter(n => n.row === ROWS - 1).every(n => n.kind === NODE.Rest), 'row kinds');
  check(map.filter(n => n.row < ROWS).every(n => n.next.length > 0), 'connected');
}
const offers = friendOffers(CHAPTERS[2], 2, new Rng(3), 4);
check(new Set(offers.map(o => o.def.id)).size === 4 && offers.every(o => o.def.rarity > 0), 'co-op friend offers differ');
const r0 = Run.start(['pongdang'], 7);
const back = Run.fromJSON(JSON.parse(JSON.stringify(r0.toJSON())));
check(back.players[0].party[0].deck.length === 11 && back.rng.state === r0.rng.state, 'save roundtrip');
check(ITEMS.every(i => !!I(i.id)) && itemReward(new Rng(1), 3).length === 3, 'items');

// ---------- bot ----------
let stalls = 0, friends = 0, legends = 0;
function botTurn(b: Battle, p: Player, side: number) {
  const s = b.sides[side];
  while (!b.over && !s.mon.dead) {
    const mon = s.mon;
    const tgt = b.enemies.filter(e => !e.dead).sort((a, c) => a.hp - c.hp)[0];
    if (!tgt) return;
    const potion = Object.keys(p.bag).find(id => I(id).kind === 'heal');
    if (potion && mon.hp < mon.maxHp * 0.35 && b.useItem(s, potion)) { p.take(potion); continue; }
    const incoming = b.enemies.filter(e => !e.dead && e.next && (e.next.dmg || e.next.slam) && b.sides[e.targetSide] === s)
      .reduce((a, e) => a + calcDamage(e, mon, e.next!) * (e.next!.hits ?? 1), 0);
    const playable = s.hand.map((_, i) => i).filter(i => b.canPlay(s, s.hand[i]));
    if (!playable.length) return;
    let pick = playable.find(i => s.hand[i].block && mon.block < incoming) ?? -1;
    if (pick < 0) {
      const score = (i: number) => { const c = s.hand[i]; return c.dmg || c.slam ? calcDamage(mon, tgt, c) * (c.hits ?? 1) * (c.all ? b.enemies.filter(e => !e.dead).length : 1) / Math.max(1, c.cost) : c.block ? 0 : 3; };
      pick = playable.sort((a, c) => score(c) - score(a))[0];
    }
    b.play(s, pick, needsTarget(s.hand[pick]) ? tgt : null);
  }
}

function levelUp(m: Member, l: LevelUp | undefined) {
  if (!l) return;
  m.deck.push(...l.learned.map(c => c.id));
  if (l.growTo) grow(m, l.growTo);
  if (m.mon.def.grow && m.mon.level >= m.mon.def.grow[0]) grow(m, F(m.mon.def.grow[1]));
}

function fight(run: Run, team: Enemy[], trainer: string | null, bonus?: string) {
  const b = new Battle(run.players.map(p => p.party), team, team.length, trainer, run.rng);
  for (let t = 0; t < 300 && !b.over; t++) {
    run.players.forEach((p, i) => botTurn(b, p, i));
    for (const s of b.sides) check(s.draw.length + s.hand.length + s.discard.length + s.exhausted.length === s.active.deck.length, 'card count');
    b.endTurn();
  }
  if (!b.over) { stalls++; if (b.canFlee) b.flee(); else return false; }
  if (b.lost) return false;
  if (b.fled) return true;
  for (const p of run.players) {
    for (const { m, r } of p.awardExp(b)) levelUp(m, r);
    p.lead.deck.push(p.cardReward(run.rng)[0].key);
    p.addItem(itemReward(run.rng, 3)[0].id);
    if (bonus) p.addItem(bonus);
    for (const id of Object.keys(p.bag)) {
      const k = I(id).kind;
      if ((k === 'equip' && !p.lead.mon.equip) || k === 'exp' || k === 'level') levelUp(p.lead, p.useOutside(id, p.lead)?.lvl);
    }
    p.healAfterWin();
  }
  return true;
}

function befriend(run: Run, p: Player, def: (typeof FRIENDS)[number], level: number, guaranteed: boolean) {
  const enc = new Befriend(def, level);
  enc.joined = guaranteed;
  while (!enc.joined && !enc.left) {
    const snack = enc.freeCookies > 0 ? null : Object.keys(p.bag).find(id => I(id).kind === 'snack');
    if (snack === undefined) return;
    enc.giveSnack(snack, p, run.rng);
  }
  if (!enc.joined) return;
  friends++; if (def.rarity === 3) legends++;
  const weakest = p.party.length < BALANCE.maxParty ? null : p.party.slice(1).sort((a, c) => a.mon.level - c.mon.level)[0];
  if (!weakest || level > weakest.mon.level) p.addFriend(def, level, weakest);
}

function simulate(players: number, runs: number) {
  const deaths = new Array(CHAPTERS.length).fill(0), lv = new Array(CHAPTERS.length).fill(0);
  let wins = 0, n = 0;
  for (const st of STARTERS) for (let s = 0; s < runs; s++) {
    const run = Run.start(Array(players).fill(st), s * 7 + st.length);
    let alive = true;
    while (alive && !run.finished) {
      const node = run.rng.pick(run.choices);
      run.enter(node);
      if (node.kind === NODE.Battle) alive = fight(run, wildTeam(run.ch, node.row, run.rng, players), null);
      else if (node.kind === NODE.Boss) { lv[run.chapter] += run.players[0].lead.mon.level; alive = fight(run, bossTeam(run.ch), F(run.ch.boss).name); }
      else if (node.kind === NODE.Rest) run.players.forEach(p => p.rest());
      else if (node.kind === NODE.Friend) friendOffers(run.ch, node.row, run.rng, players).forEach((o, i) => befriend(run, run.players[i], o.def, o.level, false));
      else {
        const p = run.players[0];
        const ev = pickEvent(run, run.rng);
        const res = ev.choices.find(c => c.enabled?.(p) ?? true)!.run(run, p, run.rng);
        levelUp(p.lead, res.levelUp);
        if (res.removeCard) p.lead.deck.splice(p.lead.deck.indexOf('bump'), 1);
        if (res.battle) alive = fight(run, res.battle, res.trainer ?? null, res.bonusItem);
        if (res.friend) befriend(run, p, res.friend, res.friendLevel!, !!res.guaranteed);
      }
      if (!alive) { deaths[run.chapter]++; break; }
      run.complete(node);
    }
    n++;
    if (alive) wins++;
  }
  console.log(`${players}P: cleared ${wins}/${n}, deaths by chapter ${deaths.join(' ')}, avg lead lv at bosses ${lv.map(x => Math.round(x / n)).join(' ')}`);
}

const runs = Number(process.argv[2] ?? 40);
simulate(1, runs);
simulate(2, Math.max(5, Math.floor(runs / 3)));
console.log(`OK. friends made ${friends}, legendary ${legends}, stalls ${stalls}`);
