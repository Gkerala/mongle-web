// A friend in a party or in battle: level-based stats and battle-only state.
import type { FriendDef } from './content.ts';
import { type Card, card, learnedBy } from './data.ts';
import { BALANCE } from './balance.ts';

export class Mon {
  def: FriendDef;
  level: number;
  hpScale: number;
  maxHp = 0; hp = 0; pow = 0; grd = 0;
  equip: string | null = null;
  // battle state
  block = 0; str = 0; weak = 0; vuln = 0; burn = 0; thorns = 0;
  isEnemy = false;

  constructor(def: FriendDef, level: number, hpScale: number) {
    this.def = def; this.level = level; this.hpScale = hpScale;
    this.recalc();
    this.hp = this.maxHp;
  }

  get name() { return this.def.name; }
  get el() { return this.def.el; }
  get dead() { return this.hp <= 0; }

  // Stats grow linearly with level. Keeps damage taken when MaxHp changes.
  recalc() {
    const d = this.def, l = this.level - 1, old = this.maxHp;
    this.maxHp = Math.round((d.hp + d.gHp * l) * this.hpScale);
    this.pow = Math.floor(d.pow + d.gPow * l);
    this.grd = Math.floor(d.grd + d.gGrd * l);
    if (old > 0 && this.hp > 0) this.hp = Math.max(1, this.hp + this.maxHp - old);
  }

  resetBattleState() { this.block = this.str = this.weak = this.vuln = this.burn = this.thorns = 0; }
}

export class Enemy extends Mon {
  moves: Card[];
  next: Card | null = null;
  step = 0;        // bosses follow their move list in order
  targetSide = 0;  // which player the next move aims at

  constructor(def: FriendDef, level: number, hpScale: number) {
    super(def, level, hpScale * (def.boss ? BALANCE.bossHpScale : 1));
    this.isEnemy = true;
    const known = learnedBy(def, def.boss ? 99 : level);
    this.moves = (def.boss ? known : known.slice(-4)).map(card);
  }
}

// One friend in a player's party: its own deck (card keys) and learned-card pool.
export interface Member {
  mon: Mon;
  exp: number;
  deck: string[];
  known: string[];
  participated: boolean;
}
