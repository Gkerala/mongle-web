// Lookups and derived rules over content.ts.
import { type CardDef, type FriendDef, type ItemDef, CARDS, FRIENDS, ITEMS, LEARN_LEVELS } from './content.ts';

// A card in a deck: its definition, possibly upgraded ("+" suffix on the key).
export interface Card extends CardDef { key: string; plus: boolean }

const cardDefs = new Map(CARDS.map(c => [c.id, c]));
const friendDefs = new Map(FRIENDS.map(f => [f.id, f]));
const itemDefs = new Map(ITEMS.map(i => [i.id, i]));
const cardCache = new Map<string, Card>();

export const F = (id: string): FriendDef => friendDefs.get(id)!;
export const I = (id: string): ItemDef => itemDefs.get(id)!;

// Upgrades make every number a bit better; the name gets a "+".
export function card(key: string): Card {
  let c = cardCache.get(key);
  if (!c) {
    const plus = key.endsWith('+');
    const d = cardDefs.get(plus ? key.slice(0, -1) : key)!;
    c = { ...d, key, plus };
    if (plus) {
      c.name = d.name + '+';
      if (d.dmg) c.dmg = d.dmg + ((d.hits ?? 1) > 1 ? 2 : 4);
      if (d.block) c.block = d.block + 4;
      if (d.heal) c.heal = d.heal + 4;
      for (const k of ['weak', 'vuln', 'burn', 'str', 'thorns'] as const) if (d[k]) c[k] = d[k]! + 1;
      if (d.draw && !d.dmg && !d.block) c.draw = d.draw + 1;
      if (d.slam || (!d.dmg && !d.block && !d.heal && !d.weak && !d.vuln && !d.burn && !d.str && !d.thorns && !d.draw)) c.cost = Math.max(0, d.cost - 1);
    }
    cardCache.set(key, c);
  }
  return c;
}

export const upgradeKey = (key: string) => (key.endsWith('+') ? key : key + '+');
export const needsTarget = (c: CardDef) => !!(c.dmg || c.slam || c.weak || c.vuln || c.burn) && !c.all;

// Card ids a friend has learned by this level (in learn order).
export const learnedBy = (f: FriendDef, level: number) => f.learn.filter((_, i) => LEARN_LEVELS[i] <= level);
export const learnedAt = (f: FriendDef, level: number) => f.learn.filter((_, i) => LEARN_LEVELS[i] === level);

export function describeCard(c: Card): string {
  const s: string[] = [];
  if (c.slam) s.push('현재 방어막만큼 피해');
  if (c.dmg) s.push(`피해 ${c.dmg}${c.hits && c.hits > 1 ? ` × ${c.hits}회` : ''}${c.all ? ' (전체)' : ''}`);
  if (c.block) s.push(`방어막 +${c.block}`);
  if (c.heal) s.push(`HP ${c.heal} 회복`);
  if (c.draw) s.push(`카드 ${c.draw}장 뽑기`);
  if (c.energy) s.push(`에너지 +${c.energy}`);
  if (c.str) s.push(`힘 +${c.str}`);
  if (c.burn) s.push(`화상 ${c.burn}${c.all && !c.dmg ? ' (전체)' : ''}`);
  if (c.weak) s.push(`약화 ${c.weak}${c.all && !c.dmg ? ' (전체)' : ''}`);
  if (c.vuln) s.push(`취약 ${c.vuln}${c.all && !c.dmg ? ' (전체)' : ''}`);
  if (c.thorns) s.push(`가시 ${c.thorns}`);
  if (c.exhaust) s.push('소멸');
  return s.join('\n');
}

export { CARDS };
