// Battle screen: drag & drop cards (attacks onto an enemy, other cards above the hand), bag, switching.
import { useEffect, useRef, useState } from 'preact/hooks';
import { EL_COLORS, elementMult } from '../core/content.ts';
import { I, needsTarget } from '../core/data.ts';
import type { Enemy, Mon } from '../core/mon.ts';
import { calcDamage } from '../core/battle.ts';
import { BALANCE } from '../core/balance.ts';
import { A, Bar, Btn, CARD_H, CARD_W, Card, ElBadge, ItemTile, MonSprite, PartyStrip, abs, hpColor } from './kit.tsx';
import { G, afterWin, endTurn, finishNode, go, me, refresh, toTitle, toast } from './state.ts';
import { stagePoint } from './stage.ts';

const PLAY_LINE = 440;
const enemyFeet = (i: number, n: number): [number, number] => [900 + (i - (n - 1) / 2) * 240, 335];

interface Float { id: number; target: Mon; text: string; kind: number; start: number }
let floats: Float[] = [];
let floatId = 0;
const FLOAT_COLORS = ['#fff', '#8ff0a4', '#ffe066', '#ffa94d', '#a5c8ff', '#c9b8ff'];

export function BattleScreen() {
  const b = G.battle!;
  const side = b.sides[0];
  const p = side.mon;
  const [drag, setDrag] = useState<{ i: number; x: number; y: number; sx: number; sy: number; moved: boolean } | null>(null);
  const sprites = useRef(new Map<Mon, HTMLElement>());
  const idle = !G.busy && !b.over && !b.needSwitch(side);

  // drain battle effects into floating texts (staggered per target) and shakes
  const now = performance.now();
  for (const fx of b.fxs) {
    const prev = floats.filter(f => f.target === fx.target).reduce((m, f) => Math.max(m, f.start + 280 / G.settings.speed), 0);
    const start = Math.max(now, prev);
    floats.push({ id: floatId++, target: fx.target, text: fx.text, kind: fx.kind, start });
    if (fx.kind === 0) setTimeout(() => sprites.current.get(fx.target)?.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }],
      { duration: 300 }), start - now);
  }
  b.fxs = [];
  floats = floats.filter(f => now - f.start < 1600);

  useEffect(() => {
    if (!b.over) return;
    const t = setTimeout(() => {
      if (G.battle !== b) return;
      if (b.lost) go('gameOver');
      else if (b.fled) finishNode();
      else afterWin();
    }, 1400 / G.settings.speed);
    return () => clearTimeout(t);
  }, [b.over]);

  // drag & drop (handlers read the latest drag state from a ref)
  const dragRef = useRef(drag);
  dragRef.current = drag;
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => { const [x, y] = stagePoint(e); setDrag(d => d && { ...d, x, y, moved: d.moved || Math.hypot(x - d.sx, y - d.sy) > 6 }); };
    const up = (e: PointerEvent) => {
      const [x, y] = stagePoint(e);
      const d = dragRef.current;
      setDrag(null);
      if (!d || !(d.moved || Math.hypot(x - d.sx, y - d.sy) > 6)) return;
      const c = side.hand[d.i];
      if (!c) return;
      if (!b.canPlay(side, c) || G.busy) { floats.push({ id: floatId++, target: p, text: '에너지가 부족해요', kind: 2, start: performance.now() }); refresh(); return; }
      const target = enemyAt(x, y);
      if (needsTarget(c)) { if (target) play(d.i, target); }
      else if (y < PLAY_LINE) play(d.i, null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [drag !== null, drag?.i]);

  function enemyAt(x: number, y: number): Enemy | null {
    const n = b.enemies.length;
    for (let i = 0; i < n; i++) {
      const [fx, fy] = enemyFeet(i, n);
      if (!b.enemies[i].dead && x > fx - 110 && x < fx + 110 && y > 140 && y < fy + 40) return b.enemies[i];
    }
    return null;
  }

  function play(i: number, target: Enemy | null) {
    const c = side.hand[i];
    if (b.play(side, i, target) && (c.dmg || c.slam)) sprites.current.get(p)?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(40px)' }, { transform: 'translateX(0)' }], { duration: 250 / G.settings.speed });
    refresh();
  }

  const dragCard = drag?.moved ? side.hand[drag.i] : null;
  const hoverEnemy = dragCard && needsTarget(dragCard) ? enemyAt(drag!.x, drag!.y) : null;
  const firstAlive = b.enemies.find(e => !e.dead) ?? null;
  const n = b.enemies.length;
  const hand = side.hand;
  const step = Math.min(CARD_W + 8, 860 / Math.max(1, hand.length));
  const x0 = 640 - (step * (hand.length - 1) + CARD_W) / 2;
  const reg = (m: Mon) => (el: HTMLElement | null) => { if (el) sprites.current.set(m, el); };
  const liftX = drag ? Math.max(160, Math.min(1110 - CARD_W * 1.15, x0 + drag.i * step - 10)) : 0;

  return (
    <div class="screen" style={{ backgroundImage: `url(${A}ui/bg_${G.run!.ch.bg}.jpg)` }}>
      <div class="topbar" style={{ height: 42 }}>
        <span class="ol title-pink" style={{ fontSize: 21 }}>{b.trainer ?? `${G.run!.ch.name}`}</span>
        <span class="ol" style={{ ...abs(0, 0, 1280, 42), textAlign: 'center', fontSize: 21, lineHeight: '42px', pointerEvents: 'none' }}>{b.turn}번째 턴</span>
        <span style={{ marginLeft: 'auto', fontSize: 15 }} class="muted-light">카드를 끌어서 친구에게 놓아요 · [E] 턴 종료</span>
        {b.canFlee && <Btn color="#b8a0d8" size={15} disabled={!idle} style={{ width: 104, height: 32 }} onClick={() => { b.flee(); refresh(); }}>도망치기</Btn>}
        <Btn color="#a8a0b8" size={15} style={{ width: 96, height: 32 }} onClick={toTitle}>나가기</Btn>
      </div>

      <img class="platform" src={`${A}ui/platform.png`} style={abs(110, 380, 320, 80)} />
      {!p.dead && <div ref={reg(p)} style={abs(0, 0, 0, 0)}><MonSprite id={p.def.id} height={220} x={270} y={420} /></div>}
      <InfoPanel x={30} y={54} w={340} m={p} />
      {Array.from({ length: BALANCE.maxParty }, (_, i) => {
        const mm = side.party[i];
        return <span class={`party-dot ${!mm ? 'none' : mm.mon.dead ? 'down' : ''}`} style={abs(40 + i * 24, 176)} />;
      })}

      {b.enemies.map((e, i) => {
        const [fx, fy] = enemyFeet(i, n);
        return (
          <>
            <img class="platform" src={`${A}ui/platform.png`} style={{ ...abs(fx - 125, fy - 32, 250, 62), filter: e === hoverEnemy ? 'sepia(1) saturate(6) hue-rotate(-30deg)' : '' }} />
            <div ref={reg(e)} class={`${e.dead ? 'faint' : ''} ${e === G.acting ? 'acting' : ''}`} style={abs(0, 0, 0, 0)}>
              <MonSprite id={e.def.id} height={e.def.boss ? 230 : 175} x={fx} y={fy} flip />
            </div>
            {!e.dead && <InfoPanel x={fx - 115} y={50} w={230} m={e} highlight={e === hoverEnemy} />}
            {!e.dead && e.next && <Intent x={fx - 125} y={fy + 22} e={e} vs={p} />}
          </>
        );
      })}

      <div class="msgbox" style={abs(380, 412, 520, 50)}>{b.log.slice(-2).map(l => <div>{l}</div>)}</div>

      <img src={`${A}ui/energy.png`} style={abs(36, 466, 116, 116)} />
      <div class="ol center" style={{ ...abs(36, 470, 116, 116), fontSize: 34, lineHeight: '116px', color: side.energy > 0 ? '#fff' : '#ddd' }}>{side.energy}/{BALANCE.maxEnergy}</div>
      <Pile x={40} label="뽑을 카드" n={side.draw.length} />
      <Pile x={1176} label="버린 카드" n={side.discard.length} tint />
      <Btn style={abs(1100, 470, 160, 56)} size={24} disabled={!idle || G.overlay !== 'none'} onClick={endTurn}>{G.busy ? '상대 차례...' : '턴 종료'}</Btn>
      <Btn style={abs(1100, 532, 78, 44)} size={17} color="#7fc8a9" disabled={!idle} onClick={() => { G.overlay = G.overlay === 'bag' ? 'none' : 'bag'; refresh(); }}>가방</Btn>
      <Btn style={abs(1182, 532, 78, 44)} size={17} color="#8fb8ff" disabled={!idle || side.party.filter(m => !m.mon.dead).length < 2}
        onClick={() => { G.overlay = G.overlay === 'switch' ? 'none' : 'switch'; refresh(); }}>교체</Btn>

      {G.overlay === 'none' && !b.needSwitch(side) && hand.map((c, i) => {
        if (dragCard && drag!.i === i) return null;
        const mid = i - (hand.length - 1) / 2;
        return (
          <div class={`hand-card ${idle ? 'live' : ''}`} style={{ ...abs(x0 + i * step, 462 + mid * mid * 2.5), zIndex: i }}
            onPointerDown={e => { if (!idle) return; const [x, y] = stagePoint(e); setDrag({ i, x, y, sx: x, sy: y, moved: false }); }}>
            <Card c={c} playable={b.canPlay(side, c) && !G.busy} from={p} vs={firstAlive} />
          </div>
        );
      })}
      {dragCard && (needsTarget(dragCard) ? (
        <>
          <Card c={dragCard} from={p} vs={hoverEnemy ?? firstAlive} zoom={1.15} style={{ ...abs(liftX / 1.15, 400 / 1.15), zIndex: 50 }} />
          <Arrow from={[liftX + CARD_W * 0.575, 400]} to={[drag!.x, drag!.y]} locked={!!hoverEnemy} />
        </>
      ) : (
        <>
          {drag!.y < PLAY_LINE && <div class="glow" style={abs(drag!.x - CARD_W * 0.55 - 6, drag!.y - CARD_H * 0.55 - 6, CARD_W * 1.1 + 12, CARD_H * 1.1 + 12)} />}
          <Card c={dragCard} from={p} vs={firstAlive} zoom={1.1} style={{ ...abs((drag!.x - CARD_W * 0.55) / 1.1, (drag!.y - CARD_H * 0.55) / 1.1), zIndex: 50 }} />
          <div class={`ol center ${drag!.y < PLAY_LINE ? 'gold' : ''}`} style={{ ...abs(drag!.x - 150, drag!.y - CARD_H * 0.55 - 36, 300, 30), fontSize: 18, zIndex: 51 }}>
            {drag!.y < PLAY_LINE ? '놓으면 사용!' : '위로 올려 주세요'}
          </div>
        </>
      ))}

      {floats.map(f => {
        const [ax, ay] = anchor(f.target);
        const big = f.kind === 0 ? 46 : f.kind === 3 ? 30 : 26;
        const color = f.kind === 0 && f.text.startsWith('-') ? '#ff6b8b' : FLOAT_COLORS[f.kind];
        return <div key={f.id} class="float ol" style={{ ...abs(ax - 200, ay - 60, 400, 60), color, fontSize: big, animationDelay: `${f.start - now}ms` }}>{f.text}</div>;
      })}

      {b.needSwitch(side) ? <SwitchPanel forced /> : G.overlay === 'switch' ? <SwitchPanel forced={false} /> : G.overlay === 'bag' ? <BattleBag /> : null}
    </div>
  );

  function anchor(m: Mon): [number, number] {
    const i = b.enemies.indexOf(m as Enemy);
    if (i < 0) return [270, 300];
    const [fx, fy] = enemyFeet(i, n);
    return [fx, fy - 110];
  }
}

function Pile({ x, label, n, tint }: { x: number; label: string; n: number; tint?: boolean }) {
  return (
    <>
      <img src={`${A}ui/cardback.png`} style={{ ...abs(x, 596, 64, 90), filter: tint ? 'hue-rotate(150deg)' : '' }} />
      <div class="ol center" style={{ ...abs(x, 596, 64, 90), lineHeight: '90px', fontSize: 26 }}>{n}</div>
      <div class="center ol" style={{ ...abs(x - 13, 686, 90, 26), fontSize: 15 }}>{label}</div>
    </>
  );
}

function Arrow({ from, to, locked }: { from: [number, number]; to: [number, number]; locked: boolean }) {
  const c: [number, number] = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 120];
  const color = locked ? '#ff6b8b' : '#ffd43b';
  return (
    <svg style={{ ...abs(0, 0, 1280, 720), pointerEvents: 'none', zIndex: 49 }}>
      <path d={`M${from[0]},${from[1]} Q${c[0]},${c[1]} ${to[0]},${to[1]}`} fill="none" stroke={color} stroke-width="8" stroke-dasharray="10 10" stroke-linecap="round" />
      <circle cx={to[0]} cy={to[1]} r={locked ? 24 : 12} fill="none" stroke={color} stroke-width="6" />
    </svg>
  );
}

function InfoPanel({ x, y, w, m, highlight }: { x: number; y: number; w: number; m: Mon; highlight?: boolean }) {
  const f = m.hp / m.maxHp;
  const chips: [string, string][] = [];
  if (m.str) chips.push([`힘 ${m.str > 0 ? '+' : ''}${m.str}`, '#e8590c']);
  if (m.burn) chips.push([`화상 ${m.burn}`, '#ff6b6b']);
  if (m.weak) chips.push([`약화 ${m.weak}`, '#9775fa']);
  if (m.vuln) chips.push([`취약 ${m.vuln}`, '#4dabf7']);
  if (m.thorns) chips.push([`가시 ${m.thorns}`, '#51cf66']);
  return (
    <div class={`panel ${highlight ? 'targeted' : ''}`} style={abs(x, y, w, 116)}>
      <div class="ol" style={{ ...abs(12, 4, w - 24, 28), fontSize: 21 }}>{m.name}</div>
      <div class="ol gold" style={{ ...abs(12, 4, w - 24, 28), fontSize: 18, textAlign: 'right' }}>Lv.{m.level}</div>
      <div class="row" style={abs(12, 36, w - 24, 22)}>
        <ElBadge el={m.el} h={20} />
        {m.equip && <img class="pixel" src={`${A}items/${m.equip}.png`} style={{ width: 24, height: 24 }} />}
      </div>
      <Bar frac={f} color={hpColor(f)} w={w - 38} h={22} label={`${Math.max(0, m.hp)} / ${m.maxHp}`} style={abs(26, 62)} />
      {m.block > 0 && <div class="block ol" style={abs(10, 54, 38, 38)}>{m.block}</div>}
      <div class="row" style={{ ...abs(12, 90, w - 24, 20), overflow: 'hidden' }}>
        {chips.map(([t, c]) => <span class="chip" style={{ background: c }}>{t}</span>)}
      </div>
    </div>
  );
}

function Intent({ x, y, e, vs }: { x: number; y: number; e: Enemy; vs: Mon }) {
  const c = e.next!;
  const eff = elementMult(c.el, vs.el);
  const attack = !!(c.dmg || c.slam);
  const what = attack ? `공격 ${calcDamage(e, vs, c)}${c.hits && c.hits > 1 ? `×${c.hits}` : ''}${c.all ? ' (전체)' : ''}`
    : c.block ? `방어 ${c.block}` : c.str ? `강해지기 +${c.str}` : c.heal ? '회복' : '방해';
  return (
    <div class="intent" style={{ ...abs(x, y, 250, 50), background: EL_COLORS[c.el] }}>
      <img src={`${A}ui/el_${c.el}.png`} style={{ width: 30, height: 30 }} />
      <div>
        <div class="ol" style={{ fontSize: 18 }}>{c.name}</div>
        <div class={`ol ${attack && eff > 1 ? 'gold' : ''}`} style={{ fontSize: 15 }}>{what}{attack && eff > 1 ? '  약점!' : ''}</div>
      </div>
    </div>
  );
}

function SwitchPanel({ forced }: { forced: boolean }) {
  const b = G.battle!, side = b.sides[0];
  return (
    <div class="panel modal" style={abs(380, 200, 520, 210)}>
      <div class="ol center title-pink" style={{ ...abs(0, 8, 520, 36), fontSize: 21 }}>{forced ? `${side.mon.name}이(가) 지쳤어요! 다음 친구는?` : '바꿀 친구 (턴을 써요)'}</div>
      <PartyStrip x={30} y={56} slotW={145} party={side.party} highlight={side.party.indexOf(side.active)}
        enabled={m => !m.mon.dead && m !== side.active}
        onPick={i => {
          G.overlay = 'none';
          if (forced) b.switchTo(side, side.party[i], !G.busy);
          else { b.switchTo(side, side.party[i], false); endTurn(); }
          refresh();
        }} />
      {!forced && <Btn color="#a8a0b8" size={15} style={abs(410, 8, 96, 32)} onClick={() => { G.overlay = 'none'; refresh(); }}>취소</Btn>}
    </div>
  );
}

function BattleBag() {
  const b = G.battle!, side = b.sides[0];
  const [hover, setHover] = useState<string | null>(null);
  const items = Object.entries(me().bag).filter(([id]) => ['heal', 'energy', 'draw', 'block', 'str', 'cure'].includes(I(id).kind)).slice(0, 15);
  return (
    <div class="panel modal" style={abs(240, 120, 800, 330)}>
      <div class="ol title-pink" style={{ ...abs(20, 8, 600, 36), fontSize: 22 }}>가방 (사용할 때 에너지 {BALANCE.itemCost})</div>
      {!items.length && <div class="muted" style={{ ...abs(20, 60, 500, 30), fontSize: 19 }}>전투에서 쓸 수 있는 도구가 없어요</div>}
      {items.map(([id, count], i) => {
        const ok = b.canUseItem(side, id);
        return (
          <div style={{ ...abs(16 + (i % 3) * 256, 50 + Math.floor(i / 3) * 52), opacity: ok ? 1 : 0.45 }} onMouseEnter={() => setHover(id)}>
            <ItemTile it={I(id)} count={count} w={248} onClick={() => {
              if (!ok) return;
              if (b.useItem(side, id)) { me().take(id); G.overlay = 'none'; refresh(); } else toast('지금은 효과가 없을 것 같아요.');
            }} />
          </div>
        );
      })}
      {hover && <div style={{ ...abs(20, 290, 640, 30), fontSize: 16 }}>{I(hover).desc}</div>}
      <Btn color="#a8a0b8" size={16} style={abs(680, 284, 100, 36)} onClick={() => { G.overlay = 'none'; refresh(); }}>닫기</Btn>
    </div>
  );
}
