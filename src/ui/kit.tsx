// Shared UI pieces. Layout uses a fixed 1280x720 stage (scaled to the window), so positions are plain pixels.
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type El, type ItemDef, EL_COLORS, EL_NAMES, TIER_NAMES, elementMult } from '../core/content.ts';
import { type Card as CardT, F, I, describeCard } from '../core/data.ts';
import type { Member, Mon } from '../core/mon.ts';
import { calcDamage } from '../core/battle.ts';
import { expTotal } from '../core/game.ts';
import { BALANCE } from '../core/balance.ts';
import { me, refresh } from './state.ts';

export const A = 'assets/';
export const TIER_COLORS = ['#fff', '#c9c4d9', '#7fd08a', '#7aa8ff', '#ffbf40'];
export { TIER_NAMES };

export const abs = (x: number, y: number, w?: number, h?: number): JSX.CSSProperties =>
  ({ position: 'absolute', left: x, top: y, ...(w !== undefined && { width: w }), ...(h !== undefined && { height: h }) });
export const hpColor = (f: number) => (f > 0.5 ? '#6ed97f' : f > 0.2 ? '#ffc94d' : '#ff6b6b');

// ---------- animated pixel sprites (tools/gen_art.py sheets) ----------
interface Sheet { img: HTMLImageElement; w: number; h: number; frames: number[][] }
const sheets = new Map<string, Promise<Sheet | null>>();

function loadSheet(id: string) {
  let p = sheets.get(id);
  if (!p) {
    p = Promise.all([
      fetch(`${A}sprites/${id}_frames.txt`).then(r => (r.ok ? r.text() : Promise.reject())),
      new Promise<HTMLImageElement>((ok, fail) => { const img = new Image(); img.onload = () => ok(img); img.onerror = fail; img.src = `${A}sprites/${id}.png`; }),
    ]).then(([txt, img]) => {
      const rows = txt.trim().split('\n').map(l => l.trim().split(' ').map(Number));
      return { img, w: rows[0][0], h: rows[0][1], frames: rows.slice(1) };
    }).catch(() => null);
    sheets.set(id, p);
  }
  return p;
}

const ticks = new Set<(frame: number) => void>();
const loop = (t: number) => { const f = Math.floor((t / 1000) * 10); for (const d of ticks) d(f); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

interface SpriteProps { id: string; height: number; x?: number; y?: number; dx?: number; flip?: boolean; style?: JSX.CSSProperties; class?: string }

// Feet at (x, y) when given; otherwise flows inline. Integer pixel scale keeps the dots crisp. flip: face left (enemies).
export function MonSprite({ id, height, x, y, dx = 0, flip = false, style, class: cls = '' }: SpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  useEffect(() => {
    let alive = true;
    setSheet(null);
    void loadSheet(id).then(s => alive && setSheet(s));
    return () => { alive = false; };
  }, [id]);
  useEffect(() => {
    if (!sheet) return;
    let last = -1;
    const draw = (f: number) => {
      const c = ref.current, fr = sheet.frames[f % sheet.frames.length];
      if (!c || f === last) return;
      last = f;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, sheet.w, sheet.h);
      ctx.drawImage(sheet.img, fr[0], fr[1], fr[2], fr[3], fr[4], fr[5], fr[2], fr[3]);
    };
    ticks.add(draw);
    return () => { ticks.delete(draw); };
  }, [sheet]);
  const k = sheet ? Math.max(1, Math.round(height / sheet.h)) : 1;
  const w = sheet ? sheet.w * k : height, h = sheet ? sheet.h * k : height;
  const pos: JSX.CSSProperties = x !== undefined ? abs(x - w / 2 + dx, (y ?? 0) - h, w, h) : { width: w, height: h };
  if (!sheet) return <div class={cls} style={{ ...pos, ...style }} />;
  return <canvas ref={ref} width={sheet.w} height={sheet.h} class={'pixel ' + cls} style={{ ...pos, transform: flip ? 'scaleX(-1)' : undefined, ...style }} />;
}

// ---------- small widgets ----------
export function ElBadge({ el, h = 26 }: { el: El; h?: number }) {
  return (
    <span class="el-badge" style={{ background: EL_COLORS[el], height: h, width: h * 3, fontSize: h * 0.52 }}>
      <img src={`${A}ui/el_${el}.png`} style={{ width: h - 4, height: h - 4 }} />
      <span>{EL_NAMES[el]}</span>
    </span>
  );
}

export function Bar({ frac, color, label, w, h, style }: { frac: number; color: string; label?: string; w: number; h: number; style?: JSX.CSSProperties }) {
  const pct = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  return (
    <div class="bar" style={{ width: w, height: h, ...style }}>
      <div class="bar-ghost" style={{ width: pct }} />
      <div class="bar-fill" style={{ width: pct, background: color }} />
      {label && <span class="ol" style={{ fontSize: h * 0.68 }}>{label}</span>}
    </div>
  );
}

export function Btn({ children, onClick, color = '#ff8fab', disabled = false, style, size = 22 }:
  { children: ComponentChildren; onClick: () => void; color?: string; disabled?: boolean; style?: JSX.CSSProperties; size?: number }) {
  return <button class="btn ol" disabled={disabled} style={{ background: color, fontSize: size, ...style }} onClick={onClick}>{children}</button>;
}

export const ItemIcon = ({ id, size, style }: { id: string; size: number; style?: JSX.CSSProperties }) =>
  <img class="pixel" src={`${A}items/${id}.png`} style={{ width: size, height: size, ...style }} />;

// ---------- cards (base 180x255; zoom scales layout and text crisply) ----------
export const CARD_W = 180, CARD_H = 255;
const KIND_NAMES = { atk: '공격', skill: '스킬', power: '파워' };

export function Card({ c, playable = true, from, vs, zoom = 1, style, onPointerDown }:
  { c: CardT; playable?: boolean; from?: Mon; vs?: Mon | null; zoom?: number; style?: JSX.CSSProperties; onPointerDown?: (e: PointerEvent) => void }) {
  let dmgLine: JSX.Element | null = null;
  if ((c.dmg || c.slam) && vs && from) {
    const eff = elementMult(c.el, vs.el);
    const tag = eff > 1 ? '효과 굉장!' : eff < 1 ? '효과 별로' : '';
    dmgLine = <div class="card-dmg" style={{ color: eff > 1 ? '#e8590c' : eff < 1 ? '#5c7cfa' : '#d6336c' }}>피해 {calcDamage(from, vs, c)}{c.hits && c.hits > 1 ? ` × ${c.hits}` : ''} {tag}</div>;
  }
  return (
    <div class={`card ${c.plus ? 'plus' : ''}`} style={{ zoom, ...style }} onPointerDown={onPointerDown as never}>
      <img class="card-frame" src={`${A}ui/card_${c.el}.png`} draggable={false} />
      <img class="card-art" src={`${A}cards/${c.id}.png`} draggable={false} />
      <img class="card-gem" src={`${A}ui/cost.png`} draggable={false} />
      <div class="card-cost">{c.cost}</div>
      <div class="card-name" style={{ fontSize: c.name.length > 6 ? 14 : 17 }}>{c.name}</div>
      <div class="card-type"><ElBadge el={c.el} h={15} /></div>
      <div class={`card-kind k-${c.kind}`}>{KIND_NAMES[c.kind]}</div>
      <div class="card-text">{dmgLine}{describeCard(c)}</div>
      {!playable && <div class="card-dim" />}
    </div>
  );
}

// ---------- party ----------
export function PartyStrip({ x, y, slotW = 132, party, highlight = -1, enabled, onPick }:
  { x: number; y: number; slotW?: number; party?: Member[]; highlight?: number; enabled?: (m: Member) => boolean; onPick?: (i: number) => void }) {
  const list = party ?? me().party;
  return (
    <>
      {Array.from({ length: BALANCE.maxParty }, (_, i) => {
        const st = abs(x + i * (slotW + 8), y, slotW, 120);
        const m = list[i];
        if (!m) return <div class="slot empty" style={st}><span class="slot-empty-text">빈 자리</span></div>;
        const en = !enabled || enabled(m);
        const f = m.mon.hp / m.mon.maxHp;
        return (
          <div class={`slot ${i === highlight ? 'hl' : ''} ${en ? 'clickable' : 'off'}`} style={st} onClick={() => en && onPick?.(i)}>
            <span class="slot-lv">Lv.{m.mon.level}</span>
            {i === 0 && <span class="slot-lead">대장</span>}
            {m.mon.equip && <ItemIcon id={m.mon.equip} size={24} style={abs(slotW - 28, 2)} />}
            <MonSprite id={m.mon.def.id} height={60} x={slotW / 2} y={76} style={m.mon.hp <= 0 ? { filter: 'grayscale(1) brightness(.7)' } : undefined} />
            <span class="slot-name ol">{m.mon.name}</span>
            <Bar frac={f} color={hpColor(f)} w={slotW - 12} h={16} label={m.mon.hp <= 0 ? '지침' : undefined} style={abs(6, 98)} />
          </div>
        );
      })}
    </>
  );
}

// 750 x 270 summary: sprite, stats, description, equip, deck.
export function Summary({ x, y, m, allowUnequip }: { x: number; y: number; m: Member; allowUnequip: boolean }) {
  const p = m.mon, d = p.def;
  const e0 = expTotal(p.level), e1 = expTotal(p.level + 1);
  return (
    <div class="panel" style={abs(x, y, 750, 270)}>
      <img class="platform" src={`${A}ui/platform.png`} style={abs(30, 120, 180, 40)} />
      <MonSprite id={d.id} height={120} x={120} y={146} />
      <div class="ol center" style={{ ...abs(10, 150, 220, 30), fontSize: 22 }}>{p.name}　Lv.{p.level}</div>
      <div class="row center" style={abs(10, 182, 220, 26)}><ElBadge el={d.el} h={24} /></div>
      <Bar frac={p.hp / p.maxHp} color={hpColor(p.hp / p.maxHp)} w={180} h={20} label={`${Math.max(0, p.hp)}/${p.maxHp}`} style={abs(30, 216)} />
      <Bar frac={(m.exp - e0) / Math.max(1, e1 - e0)} color="#8fb8ff" w={180} h={10} style={abs(30, 240)} />
      <div class="desc" style={abs(250, 14, 330, 74)}>{d.desc}</div>
      <table class="stats" style={abs(250, 96, 330)}><tbody>
        <tr><td>HP</td><td>{p.maxHp}</td><td class="hint">체력</td></tr>
        <tr><td>힘</td><td>{p.pow}</td><td class="hint">공격 피해에 더해짐</td></tr>
        <tr><td>단단함</td><td>{p.grd}</td><td class="hint">방어막에 절반이 더해짐</td></tr>
      </tbody></table>
      {d.grow && <div style={{ ...abs(250, 196, 330), fontSize: 15, color: '#8a6fb3' }}>Lv.{d.grow[0]}에 {F(d.grow[1]).name}(으)로 자라요</div>}
      <div class="muted" style={abs(590, 14, 150)}>장신구</div>
      {p.equip ? (
        <>
          <ItemIcon id={p.equip} size={36} style={abs(590, 40)} />
          <div style={{ ...abs(632, 44, 110), fontSize: 15 }}>{I(p.equip).name}</div>
          {allowUnequip && <Btn color="#b8a0d8" size={15} style={abs(632, 78, 80, 30)} onClick={() => { me().unequip(m); refresh(); }}>빼기</Btn>}
        </>
      ) : <div class="muted" style={abs(590, 44, 150)}>없음</div>}
      <div style={{ ...abs(590, 130, 150), fontSize: 15, whiteSpace: 'pre-line' }}>{`덱 ${m.deck.length}장\n배운 카드 ${m.known.length}종\n강화 ${m.deck.filter(k => k.endsWith('+')).length}장`}</div>
    </div>
  );
}

export function ItemTile({ it, count, selected, onClick, w = 230, style }: { it: ItemDef; count: number; selected?: boolean; onClick?: () => void; w?: number; style?: JSX.CSSProperties }) {
  return (
    <div class={`tile clickable ${selected ? 'hl' : ''}`} style={{ width: w, borderBottomColor: TIER_COLORS[it.tier], ...style }} onClick={onClick}>
      <ItemIcon id={it.id} size={40} />
      <div>
        <div style={{ fontSize: 16 }}>{it.name}</div>
        <div class="gold" style={{ fontSize: 15 }}>× {count}</div>
      </div>
    </div>
  );
}
