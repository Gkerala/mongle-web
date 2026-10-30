// Card battle rules (Slay the Spire style). Each player is a Side (party of up to 3, one active friend,
// own deck/hand/energy); single player is one side. Enemies aim each move at one side's active friend.
import { type El, elementMult } from './content.ts';
import { type Card, I, card } from './data.ts';
import { type Member, Mon, Enemy } from './mon.ts';
import { BALANCE } from './balance.ts';
import type { Rng } from './rng.ts';

// Visual event for the UI (damage numbers, messages). Logic never reads these.
export interface Fx { target: Mon; text: string; kind: number } // 0 damage, 1 heal/buff, 2 info, 3 super effective, 4 not very effective, 5 send-out

export class Side {
  party: Member[];
  active: Member;
  draw: Card[] = [];
  hand: Card[] = [];
  discard: Card[] = [];
  exhausted: Card[] = [];
  energy = 0;
  firstTurn = true;

  constructor(party: Member[]) {
    this.party = party;
    this.active = party.find(m => !m.mon.dead) ?? party[0];
  }

  get mon() { return this.active.mon; }
  get out() { return this.party.every(m => m.mon.dead); }
}

const RIBBON: Record<string, El> = { ribbon_fire: 'fire', ribbon_water: 'water', ribbon_leaf: 'leaf', ribbon_star: 'star' };

// Damage of one hit of `c` from src to dst, before block.
export function calcDamage(src: Mon, dst: Mon, c: Card): number {
  let base = c.slam ? src.block : (c.dmg ?? 0) + src.pow + src.str + (src.equip === 'crown' ? 3 : 0);
  if (base <= 0) return 0;
  base *= elementMult(c.el, dst.el);
  if (c.el === src.el) base *= BALANCE.stab;
  if (src.equip && RIBBON[src.equip] === c.el) base *= 1.25;
  if (src.weak > 0) base *= 0.75;
  if (dst.vuln > 0) base *= 1.5;
  if (src.isEnemy) base *= BALANCE.enemyDamageScale;
  return Math.max(1, Math.floor(base));
}

export const blockOf = (src: Mon, c: Card) => (c.block ? c.block + Math.floor(src.grd / 2) : 0);
export const healOf = (src: Mon, c: Card) => (c.heal ? c.heal + Math.floor(src.level / 3) : 0);
const burnTick = (u: Mon) => u.burn * (1 + Math.floor(u.level / 10));

export class Battle {
  sides: Side[];
  enemies: Enemy[];      // field slots (fainted ones stay until replaced)
  reserve: Enemy[];      // the boss's helpers waiting to join
  all: Enemy[];          // every enemy that took part (for EXP)
  trainer: string | null;
  turn = 0;
  fled = false;
  log: string[] = [];
  fxs: Fx[] = [];
  rng: Rng;

  constructor(parties: Member[][], team: Enemy[], fieldSize: number, trainer: string | null, rng: Rng) {
    this.rng = rng;
    this.trainer = trainer;
    this.all = [...team];
    this.enemies = team.slice(0, fieldSize);
    this.reserve = team.slice(fieldSize);
    for (const p of parties) for (const m of p) { m.mon.resetBattleState(); m.participated = false; }
    this.sides = parties.map(p => new Side(p));
    const hpScale = 1 + BALANCE.coopEnemyHp * (parties.length - 1);
    if (hpScale > 1) for (const e of this.all) { e.maxHp = Math.floor(e.maxHp * hpScale); e.hp = e.maxHp; }
    for (const e of this.enemies) this.pickIntent(e);
    this.say(trainer ? `${trainer}이(가) 앞을 막아섰다!` : `앗! ${this.enemies.map(e => e.name).join(', ')}이(가) 나타났다!`);
    for (const s of this.sides) this.setActive(s, s.active);
    this.startPlayerTurn();
  }

  get won() { return !this.fled && this.enemies.every(e => e.dead) && this.reserve.length === 0; }
  get lost() { return this.sides.every(s => s.out); }
  get over() { return this.won || this.lost || this.fled; }
  get canFlee() { return this.trainer === null && !this.over; }
  needSwitch(s: Side) { return !this.over && s.mon.dead && !s.out; }

  flee() {
    if (!this.canFlee) return;
    this.fled = true;
    this.say('살금살금 도망쳤다!');
  }

  private say(s: string) { this.log.push(s); }
  private show(target: Mon, text: string, kind: number) { this.fxs.push({ target, text, kind }); }

  private setActive(s: Side, m: Member) {
    s.active = m;
    m.participated = true;
    s.draw = this.rng.shuffle(m.deck.map(card));
    s.hand = []; s.discard = []; s.exhausted = [];
    s.firstTurn = true;
    this.say(`힘내, ${m.mon.name}!`);
    this.show(m.mon, `힘내, ${m.mon.name}!`, 5);
  }

  // A voluntary switch uses up that player's turn. drawHand: replacing a friend that fainted during the player's own turn.
  switchTo(s: Side, m: Member, drawHand: boolean) {
    if (m === s.active || m.mon.dead) return;
    if (!s.mon.dead) this.say(`${s.mon.name}, 잠깐 쉬어!`);
    s.mon.resetBattleState();
    this.setActive(s, m);
    if (drawHand) this.drawCards(s, BALANCE.handSize);
  }

  drawCards(s: Side, n: number) {
    for (let i = 0; i < n && s.hand.length < 10; i++) {
      if (s.draw.length === 0) {
        if (s.discard.length === 0) return;
        s.draw = this.rng.shuffle(s.discard);
        s.discard = [];
      }
      s.hand.push(s.draw.pop()!);
    }
  }

  private sendOut() {
    for (let i = 0; i < this.enemies.length && this.reserve.length > 0; i++) {
      if (!this.enemies[i].dead) continue;
      const e = this.reserve.shift()!;
      this.enemies[i] = e;
      this.pickIntent(e);
      this.say(`${e.name}이(가) 뛰어들었다!`);
      this.show(e, `Lv.${e.level} ${e.name}`, 5);
    }
  }

  // ---------- turn flow ----------

  startPlayerTurn() {
    this.turn++;
    for (const s of this.sides) {
      const p = s.mon;
      if (s.out || p.dead) continue;
      p.block = 0;
      p.thorns = p.equip === 'cactusglove' ? 3 : 0;
      s.energy = BALANCE.maxEnergy;
      if (p.equip === 'earmuffs') { p.block += 4; this.show(p, '방어막 +4', 1); }
      if (p.equip === 'brooch' && this.rng.int(4) === 0) { s.energy++; this.show(p, '에너지 +1', 1); }
      this.drawCards(s, BALANCE.handSize + (s.firstTurn && p.equip === 'clover' ? 2 : 0));
      s.firstTurn = false;
    }
  }

  endPlayerTurn() {
    if (this.over) return;
    for (const s of this.sides) {
      s.discard.push(...s.hand);
      s.hand = [];
      if (!s.mon.dead) this.endOfTurn(s.mon);
    }
  }

  // Burn ticks, weak/vulnerable wear off, scarf heals.
  private endOfTurn(u: Mon) {
    if (u.burn > 0) { this.say(`${u.name}은(는) 화상으로 아파한다`); this.damage(u, burnTick(u), true); u.burn--; }
    if (u.dead) return;
    if (u.weak > 0) u.weak--;
    if (u.vuln > 0) u.vuln--;
    if (u.equip === 'scarf') this.heal(u, Math.max(1, Math.floor(u.maxHp * 0.05)));
  }

  private aliveSides() { return this.sides.filter(s => !s.mon.dead); }

  enemyAct(e: Enemy) {
    if (this.over || e.dead) return;
    const sides = this.aliveSides();
    if (!sides.length) return;
    const target = (this.sides[e.targetSide] && !this.sides[e.targetSide].mon.dead ? this.sides[e.targetSide] : this.rng.pick(sides)).mon;
    e.block = 0;
    e.thorns = 0;
    this.useCard(e, e.next!, target);
    this.endOfTurn(e);
    if (!e.dead) this.pickIntent(e);
    this.sendOut();
  }

  // Whole enemy phase at once (tests / headless); fainted actives are replaced by the next conscious party member.
  endTurn() {
    this.endPlayerTurn();
    for (const e of [...this.enemies]) this.enemyAct(e);
    for (const s of this.sides) if (this.needSwitch(s)) this.switchTo(s, s.party.find(m => !m.mon.dead)!, false);
    if (!this.over) this.startPlayerTurn();
  }

  private pickIntent(e: Enemy) {
    if (e.def.boss) e.next = e.moves[e.step++ % e.moves.length];
    else {
      let m = this.rng.pick(e.moves);
      if (!m.dmg && !m.slam && e.next && !e.next.dmg) m = this.rng.pick(e.moves); // mostly attack
      e.next = m;
    }
    const alive = this.sides.map((s, i) => (s.out ? -1 : i)).filter(i => i >= 0);
    e.targetSide = alive.length ? this.rng.pick(alive) : 0;
  }

  // ---------- cards and items ----------

  canPlay(s: Side, c: Card) { return !this.over && !s.mon.dead && c.cost <= s.energy; }

  play(s: Side, handIndex: number, target: Enemy | null) {
    const c = s.hand[handIndex];
    if (!this.canPlay(s, c)) return false;
    if (!target || target.dead) target = this.enemies.find(e => !e.dead)!;
    s.energy -= c.cost;
    s.hand.splice(handIndex, 1);
    this.useCard(s.mon, c, target, s);
    (c.exhaust ? s.exhausted : s.discard).push(c);
    this.sendOut();
    return true;
  }

  canUseItem(s: Side, id: string) {
    const k = I(id).kind;
    return !this.over && !s.mon.dead && s.energy >= BALANCE.itemCost && ['heal', 'energy', 'draw', 'block', 'str', 'cure'].includes(k);
  }

  useItem(s: Side, id: string) {
    if (!this.canUseItem(s, id)) return false;
    const it = I(id), p = s.mon;
    switch (it.kind) {
      case 'heal': if (p.hp >= p.maxHp) return false; this.heal(p, Math.floor((p.maxHp * it.a) / 100)); break;
      case 'energy': s.energy += it.a; this.show(p, `에너지 +${it.a}`, 1); break;
      case 'draw': this.drawCards(s, it.a); this.show(p, `카드 +${it.a}`, 1); break;
      case 'block': p.block += it.a; this.show(p, `방어막 +${it.a}`, 1); break;
      case 'str': p.str += it.a; this.show(p, `힘 +${it.a}`, 1); break;
      case 'cure': if (!p.burn && !p.weak && !p.vuln) return false; p.burn = p.weak = p.vuln = 0; this.show(p, '개운해!', 1); break;
    }
    s.energy -= BALANCE.itemCost;
    this.say(`${it.name}을(를) 사용했다!`);
    return true;
  }

  // ---------- card resolution (shared by players and enemies) ----------

  private useCard(user: Mon, c: Card, target: Mon, side?: Side) {
    this.say(`${user.name}의 ${c.name}!`);
    const foes: Mon[] = user.isEnemy ? this.aliveSides().map(s => s.mon) : this.enemies.filter(e => !e.dead);
    const targets = c.all ? foes : [target];
    if (c.block) { const b = blockOf(user, c); user.block += b; this.show(user, `방어막 +${b}`, 1); }
    if (c.heal) this.heal(user, healOf(user, c));
    if (c.str) { user.str += c.str; this.show(user, `힘 +${c.str}`, 1); }
    if (c.thorns) { user.thorns += c.thorns + Math.floor(user.grd / 3); this.show(user, `가시 +${c.thorns}`, 1); }
    if (side && c.draw) this.drawCards(side, c.draw);
    if (side && c.energy) side.energy += c.energy;
    for (const t of targets) {
      if (t.dead) continue;
      if (c.dmg || c.slam) {
        const eff = elementMult(c.el, t.el);
        for (let h = 0; h < (c.hits ?? 1) && !t.dead; h++) {
          this.damage(t, calcDamage(user, t, c));
          if (t.thorns > 0 && !user.dead) { this.say(`가시에 찔렸다!`); this.damage(user, t.thorns, true); }
        }
        if (eff > 1) { this.say('효과가 굉장했다!'); this.show(t, '효과 굉장!', 3); }
        else if (eff < 1) { this.say('효과가 별로인 것 같다...'); this.show(t, '효과 별로...', 4); }
      }
      if (t.dead) continue;
      if (c.burn) { t.burn += c.burn; this.show(t, `화상 ${c.burn}`, 2); }
      if (c.weak) { t.weak += c.weak; this.show(t, `약화 ${c.weak}`, 2); }
      if (c.vuln) { t.vuln += c.vuln; this.show(t, `취약 ${c.vuln}`, 2); }
    }
  }

  // Returns HP actually lost. Burn / thorns ignore Block.
  private damage(t: Mon, d: number, ignoreBlock = false) {
    const blocked = ignoreBlock ? 0 : Math.min(d, t.block);
    t.block -= blocked;
    const lost = Math.min(t.hp, d - blocked);
    t.hp -= lost;
    this.show(t, blocked > 0 && lost === 0 ? '막았다!' : `-${d - blocked}`, 0);
    if (t.dead) this.say(`${t.name}은(는) 지쳐서 쓰러졌다!`);
    return lost;
  }

  private heal(t: Mon, n: number) {
    n = Math.min(n, t.maxHp - t.hp);
    if (n <= 0 || t.dead) return;
    t.hp += n;
    this.show(t, `+${n}`, 1);
  }
}
