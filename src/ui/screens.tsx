// All non-battle screens.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { CHAPTERS, ENDING, FRIENDS, STARTERS, STORY, TIER_NAMES } from '../core/content.ts';
import { F, I, card, upgradeKey } from '../core/data.ts';
import { type MapNode, NODE, ROWS, dropChance, expTotal, wildLevel } from '../core/game.ts';
import { BALANCE } from '../core/balance.ts';
import { Rng } from '../core/rng.ts';
import { A, Bar, Btn, CARD_W, Card, ElBadge, ItemIcon, ItemTile, MonSprite, PartyStrip, Summary, TIER_COLORS, abs } from './kit.tsx';
import {
  G, applyGrowth, finishNode, go, loadGame, me, newGame, queueLevelUp, readSave, refresh, runPending,
  save, saveSettings, sel, startBattle, startFriend, startNode, toItemReward, toTitle, toast,
} from './state.ts';

export const VERSION = 'v1.0';

function useTicker() {
  const [, set] = useState(0);
  useEffect(() => {
    let id = 0;
    const tick = () => { set(v => v + 1); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
}
const elapsed = () => ((performance.now() - G.screenAt) / 1000) * G.settings.speed;

export function Screen({ bg, dim = 0, children }: { bg: string; dim?: number; children: ComponentChildren }) {
  return (
    <div class="screen" style={{ backgroundImage: `url(${A}ui/bg_${bg}.jpg)` }}>
      {dim > 0 && <div class="dim" style={{ background: `rgba(40,20,60,${dim})` }} />}
      {children}
    </div>
  );
}

const bg = () => G.run?.ch.bg ?? 'title';
const Title = ({ y, children, size = 44, w = 1280 }: { y: number; children: ComponentChildren; size?: number; w?: number }) =>
  <div class="title-pink ol center" style={{ ...abs(0, y, w, size + 16), fontSize: size }}>{children}</div>;
const Sub = ({ y, children, size = 22, w = 1280 }: { y: number; children: ComponentChildren; size?: number; w?: number }) =>
  <div class="ol center" style={{ ...abs(0, y, w, size + 12), fontSize: size }}>{children}</div>;

// ---------- title / story / settings / starter / book ----------

export function TitleScreen() {
  const saved = readSave();
  const parade = ['bulssi', 'mochi', 'pongdang', 'somgureum', 'saekong', 'byeolttong'];
  return (
    <Screen bg="title">
      {parade.map((id, i) => <MonSprite id={id} height={96} x={140 + i * 200} y={640 + (i % 2) * 20} />)}
      <Title y={60} size={84}>몽글몽글 원정대</Title>
      <Sub y={160} size={24}>귀여운 친구들과 함께하는 덱빌딩 카드 모험</Sub>
      <Btn style={abs(480, 225, 320, 58)} size={24} color={G.confirmNew ? '#ff6b6b' : '#ff8fab'}
        onClick={() => { if (saved && !G.confirmNew) { G.confirmNew = true; refresh(); } else go('story'); }}>
        {G.confirmNew ? '정말 새로 시작할까요?' : '새 모험'}
      </Btn>
      {G.confirmNew && <div class="ol center" style={{ ...abs(340, 284, 600, 22), fontSize: 15 }}>저장된 모험이 지워져요. 한 번 더 누르면 시작해요.</div>}
      <Btn style={abs(480, 305, 320, 58)} size={24} color="#8fb8ff" disabled={!saved} onClick={loadGame}>이어하기</Btn>
      {saved && <div class="ol center" style={{ ...abs(340, 364, 600, 22), fontSize: 15 }}>{saved.players[0].lead.mon.name} Lv.{saved.players[0].lead.mon.level} · {saved.ch.name}</div>}
      <Btn style={abs(480, 385, 320, 58)} size={24} color="#b8a0e8" onClick={() => go('book')}>친구 도감</Btn>
      <Btn style={abs(480, 465, 320, 58)} size={24} color="#9fd4b8" onClick={() => { G.settingsBack = 'title'; go('settings'); }}>설정</Btn>
      <div class="ol" style={{ ...abs(20, 690, 1240, 24), fontSize: 14, textAlign: 'right' }}>{VERSION} · 모든 캐릭터·그림·이야기는 이 게임만의 오리지널입니다</div>
    </Screen>
  );
}

export function StoryScreen() {
  const [page, setPage] = useState(0);
  return (
    <Screen bg="title" dim={0.35}>
      <Title y={70} size={40}>몽글섬 이야기</Title>
      <MonSprite id="meokgureum" height={160} x={640} y={330} />
      <div class="panel story" style={abs(190, 360, 900, 170)}>
        {STORY.slice(0, page + 1).map(t => <p>{t}</p>)}
      </div>
      <Btn style={abs(520, 560, 240, 60)} size={24} onClick={() => (page < STORY.length - 1 ? setPage(page + 1) : go('starter'))}>
        {page < STORY.length - 1 ? '다음' : '원정 떠나기!'}
      </Btn>
    </Screen>
  );
}

export function SettingsScreen() {
  const speeds = [1, 1.5, 2.2], names = ['보통', '빠르게', '아주 빠르게'];
  const idx = Math.max(0, speeds.indexOf(G.settings.speed));
  const full = !!document.fullscreenElement;
  const Row = ({ y, label, value, step }: { y: number; label: string; value: string; step: (d: number) => void }) => (
    <>
      <div class="ol" style={{ ...abs(50, y, 200, 56), fontSize: 24, lineHeight: '56px' }}>{label}</div>
      <div class="field" style={abs(270, y, 340, 56)}>{value}</div>
      <Btn color="#b8a0e8" style={abs(274, y + 4, 48, 48)} onClick={() => step(-1)}>◀</Btn>
      <Btn color="#b8a0e8" style={abs(558, y + 4, 48, 48)} onClick={() => step(1)}>▶</Btn>
    </>
  );
  return (
    <Screen bg="title" dim={0.3}>
      <div class="panel" style={abs(310, 150, 660, 380)}>
        <Title y={20} size={36} w={660}>설정</Title>
        <Row y={100} label="화면" value={full ? '전체 화면' : '창 모드'} step={() => { void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).finally(refresh); }} />
        <Row y={180} label="전투 속도" value={names[idx]} step={d => { G.settings.speed = speeds[(idx + d + 3) % 3]; saveSettings(); refresh(); }} />
        <Btn style={abs(220, 290, 220, 56)} onClick={() => go(G.settingsBack)}>돌아가기</Btn>
      </div>
    </Screen>
  );
}

export function StarterScreen() {
  return (
    <Screen bg="title" dim={0.2}>
      <Title y={24} size={40}>함께 떠날 첫 친구를 골라요</Title>
      <Sub y={84} size={18}>5레벨에서 시작해요 · 친구는 최대 {BALANCE.maxParty}명까지 함께할 수 있어요</Sub>
      {STARTERS.map((id, i) => {
        const d = F(id), mid = F(d.grow![1]), last = F(mid.grow![1]);
        return (
          <div class="panel clickable lift" style={abs(110 + i * 370, 130, 320, 520)} onClick={() => newGame(id)}>
            <img class="platform" src={`${A}ui/platform.png`} style={abs(60, 170, 200, 50)} />
            <MonSprite id={id} height={150} x={160} y={200} />
            <div class="ol center" style={{ ...abs(0, 214, 320, 40), fontSize: 30 }}>{d.name}</div>
            <div class="row center" style={abs(0, 256, 320, 28)}><ElBadge el={d.el} /></div>
            <div class="desc center" style={abs(20, 292, 280, 70)}>{d.desc}</div>
            <div class="row center" style={abs(0, 370, 320, 90)}>
              <MonSprite id={mid.id} height={60} /><span class="muted">→</span><MonSprite id={last.id} height={70} />
            </div>
            <div class="center muted" style={abs(0, 462, 320, 24)}>Lv.{d.grow![0]} {mid.name} → Lv.{mid.grow![0]} {last.name}</div>
          </div>
        );
      })}
      <Btn color="#a8a0b8" style={abs(540, 662, 200, 46)} onClick={toTitle}>돌아가기</Btn>
    </Screen>
  );
}

export function BookScreen() {
  const [pick, setPick] = useState('bulssi');
  const list = FRIENDS;
  const d = F(pick);
  const rarity = d.boss ? '보스' : ['처음 친구', '흔함', '드묾', '전설'][d.rarity];
  return (
    <Screen bg="title" dim={0.35}>
      <Title y={14} size={36}>친구 도감</Title>
      <div class="grid book" style={abs(30, 70, 760, 620)}>
        {list.map(f => (
          <div class={`book-cell clickable ${f.id === pick ? 'hl' : ''}`} onClick={() => setPick(f.id)}>
            <MonSprite id={f.id} height={48} />
            <span>{f.name}</span>
          </div>
        ))}
      </div>
      <div class="panel" style={abs(810, 70, 440, 560)}>
        <img class="platform" src={`${A}ui/platform.png`} style={abs(100, 200, 240, 56)} />
        <MonSprite id={pick} height={180} x={220} y={230} />
        <div class="ol center" style={{ ...abs(0, 244, 440, 40), fontSize: 30 }}>{d.name}</div>
        <div class="row center" style={abs(0, 288, 440, 28)}><ElBadge el={d.el} /><span class="chip" style={{ background: '#b8a0e8' }}>{rarity}</span></div>
        <div class="desc center" style={abs(30, 330, 380, 90)}>{d.desc}</div>
        <div class="center" style={{ ...abs(0, 430, 440, 70), fontSize: 15, whiteSpace: 'pre-line' }}>
          {`배우는 카드: ${d.learn.map(k => card(k).name).join(', ')}`}
        </div>
        {d.grow && <div class="center" style={{ ...abs(0, 510, 440, 24), color: '#8a6fb3' }}>Lv.{d.grow[0]}에 {F(d.grow[1]).name}(으)로 자라요</div>}
      </div>
      <Btn color="#a8a0b8" style={abs(930, 650, 200, 50)} onClick={toTitle}>닫기</Btn>
    </Screen>
  );
}

// ---------- map ----------

const KIND_NAMES = ['전투', '???', '쉼터', '새 친구', '보스'];
const KIND_DESC = ['길을 막는 친구들과 카드 대결', '무슨 일이 일어날지 몰라요', '쉬거나 카드를 강화해요', '새 친구를 사귈 기회 (낮은 확률로 전설의 친구!)', '이 장의 보스'];
const KIND_SYMBOL = ['!', '?', '♨', '♥', '★'];
const KIND_COLORS = ['#ff8a8a', '#b38ae0', '#7fd09a', '#ff9ec4', '#ffc94d'];
const nodePos = (n: MapNode): [number, number] => (n.row < ROWS ? [100 + n.row * 150, 100 + n.col * 66] : [1060, 232]);

export function MapScreen() {
  const run = G.run!;
  const [hover, setHover] = useState<MapNode | null>(null);
  const cur = run.current, choices = run.choices;
  const visited = new Set(run.path.map(([r, c]) => `${r},${c}`));
  const done = (n: MapNode) => visited.has(`${n.row},${n.col}`);
  return (
    <Screen bg={run.ch.bg} dim={0.15}>
      <div class="topbar">
        <span class="ol title-pink" style={{ fontSize: 26 }}>{run.chapter + 1}장 · {run.ch.name}</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
          {CHAPTERS.map((c, i) => <span class={`badge ${i < run.chapter ? 'got' : ''}`} title={c.badge}>★</span>)}
        </span>
      </div>
      <div class="mapbox" style={abs(30, 58, 1220, 372)} />
      <svg style={abs(0, 0, 1280, 720)}>
        {run.map.flatMap(n => n.next.map(nx => {
          const [x1, y1] = nodePos(n), [x2, y2] = nodePos(nx);
          const walked = done(n) && done(nx), open = n === cur && choices.includes(nx);
          return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={walked ? '#ff8fab' : open ? '#fff' : 'rgba(255,255,255,.45)'} stroke-width={walked || open ? 6 : 3} stroke-dasharray="2 10" stroke-linecap="round" />;
        }))}
      </svg>
      {run.map.map(n => {
        const [x, y] = nodePos(n);
        const boss = n.kind === NODE.Boss;
        const r = boss ? 34 : 22;
        const avail = choices.includes(n);
        return (
          <>
            <div class={`node ${avail ? 'avail' : ''} ${n === cur ? 'cur' : ''} ${done(n) ? 'done' : ''}`}
              style={{ ...abs(x - r, y - r, r * 2, r * 2), background: KIND_COLORS[n.kind], fontSize: r }}
              onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(null)} onClick={() => avail && startNode(n)}>
              {boss ? <MonSprite id={run.ch.boss} height={56} /> : done(n) ? '✓' : KIND_SYMBOL[n.kind]}
            </div>
            {boss && <div class="ol center" style={{ ...abs(x - 80, y + r + 2, 160, 24), fontSize: 17 }}>{F(run.ch.boss).name}</div>}
          </>
        );
      })}
      {KIND_NAMES.map((name, k) => (
        <div class="row" style={abs(50 + k * 150, 396, 150, 26)}>
          <span class="node small" style={{ background: KIND_COLORS[k] }}>{KIND_SYMBOL[k]}</span>
          <span class="ol" style={{ fontSize: 16 }}>{name}</span>
        </div>
      ))}
      <div class="ol" style={{ ...abs(800, 396, 450, 26), fontSize: 16, textAlign: 'right' }}>
        {hover ? (hover.kind === NODE.Boss
          ? `보스 ${F(run.ch.boss).name} · Lv.${run.ch.bossLv}`
          : `${KIND_NAMES[hover.kind]}: ${KIND_DESC[hover.kind]}` + (hover.kind === NODE.Battle || hover.kind === NODE.Friend ? ` · Lv.${wildLevel(run.ch, hover.row, new Rng(0))} 전후` : ''))
          : '반짝이는 곳을 눌러 이동해요'}
      </div>
      <PartyStrip x={40} y={440} highlight={G.sel} onPick={i => { G.sel = i; refresh(); }} />
      <Summary x={490} y={440} m={sel()} allowUnequip />
      <Btn color="#7fc8a9" style={abs(40, 572, 205, 56)} onClick={() => { G.bagSel = null; go('bag'); }}>가방</Btn>
      <Btn color="#8fb8ff" style={abs(255, 572, 205, 56)} onClick={() => { G.deckMode = 'view'; G.deckBack = 'map'; go('deck'); }}>덱 보기</Btn>
      <Btn color="#ffb86b" size={18} style={abs(40, 638, 160, 50)} disabled={G.sel === 0}
        onClick={() => { const p = me(), m = sel(); p.party.splice(p.party.indexOf(m), 1); p.party.unshift(m); G.sel = 0; save(); refresh(); }}>
        {G.sel === 0 ? '대장' : '대장으로'}
      </Btn>
      <Btn color="#b8a0e8" size={18} style={abs(210, 638, 120, 50)} onClick={() => { G.settingsBack = 'map'; go('settings'); }}>설정</Btn>
      <Btn color="#a8a0b8" size={18} style={abs(340, 638, 120, 50)} onClick={() => { save(); toTitle(); }}>메인 메뉴</Btn>
    </Screen>
  );
}

// ---------- bag ----------

const BAG_TABS = ['전체', '간식·음료', '열매', '장신구', '친구 간식'];
function inTab(id: string, tab: number) {
  const it = I(id);
  if (tab === 1) return !it.fruit && it.kind !== 'equip' && it.kind !== 'snack';
  if (tab === 2) return !!it.fruit;
  if (tab === 3) return it.kind === 'equip';
  if (tab === 4) return it.kind === 'snack';
  return true;
}
const usableOutside = (id: string) => ['heal', 'revive', 'level', 'exp', 'equip'].includes(I(id).kind);

export function ItemDetail({ id, x, y }: { id: string; x: number; y: number }) {
  const it = I(id);
  return (
    <div class="panel" style={abs(x, y, 490, 250)}>
      <ItemIcon id={id} size={72} style={abs(16, 14)} />
      <div class="ol" style={{ ...abs(104, 16, 380, 36), fontSize: 26 }}>{it.name}</div>
      <div style={{ ...abs(104, 54, 380, 26), fontSize: 16, color: TIER_COLORS[it.tier] }} class="ol">{TIER_NAMES[it.tier]} · 나올 확률 {(dropChance(it) * 100).toFixed(2)}%</div>
      <div style={{ ...abs(16, 104, 458, 130), fontSize: 20 }}>{it.desc}</div>
    </div>
  );
}

export function BagScreen() {
  const p = me();
  const ids = Object.keys(p.bag).filter(id => inTab(id, G.bagTab)).sort((a, b) => I(a).kind.localeCompare(I(b).kind) || a.localeCompare(b));
  const it = G.bagSel && p.bag[G.bagSel] ? I(G.bagSel) : null;
  const use = (i: number) => {
    if (!it || !usableOutside(it.id)) return;
    const m = p.party[i];
    const res = p.useOutside(it.id, m);
    if (!res) { toast('지금은 효과가 없을 것 같아요.'); return; }
    toast(res.msg);
    G.pending = [];
    queueLevelUp(m, res.lvl);
    save();
    if (G.pending.length) { G.afterPending = () => { save(); go('bag'); }; runPending(); }
    else refresh();
  };
  return (
    <Screen bg={bg()} dim={0.45}>
      <div class="ol title-pink" style={{ ...abs(30, 10, 140, 50), fontSize: 36 }}>가방</div>
      {BAG_TABS.map((t, i) => <Btn size={17} color={G.bagTab === i ? '#ff8fab' : '#a8a0b8'} style={abs(170 + i * 130, 16, 120, 40)} onClick={() => { G.bagTab = i; G.bagSel = null; refresh(); }}>{t}</Btn>)}
      {!ids.length && <div class="ol" style={{ ...abs(30, 80, 700, 40), fontSize: 22 }}>비어 있어요</div>}
      <div class="grid" style={abs(30, 76, 720, 450)}>
        {ids.map(id => <ItemTile it={I(id)} count={p.bag[id]} selected={G.bagSel === id} onClick={() => { G.bagSel = id; refresh(); }} />)}
      </div>
      {it && <>
        <ItemDetail id={it.id} x={760} y={76} />
        <div class="ol" style={{ ...abs(760, 336, 490, 30), fontSize: 18 }}>
          {it.kind === 'snack' ? '새 친구를 사귈 때 줄 수 있어요' : usableOutside(it.id) ? (it.kind === 'equip' ? '아래에서 달아 줄 친구를 골라요' : '아래에서 사용할 친구를 골라요') : '전투 중에 쓸 수 있어요'}
        </div>
      </>}
      <PartyStrip x={30} y={560} onPick={use} />
      <Btn color="#a8a0b8" style={abs(1060, 660, 190, 50)} onClick={() => go('map')}>닫기</Btn>
    </Screen>
  );
}

// ---------- events / befriending / rest ----------

export function EventScreen() {
  const ev = G.ev!, p = me();
  return (
    <Screen bg={bg()} dim={0.4}>
      <div class="panel" style={abs(160, 50, 960, 620)}>
        <Title y={20} size={40} w={960}>{ev.title}</Title>
        {ev.icon && <img class="platform" src={`${A}ui/platform.png`} style={abs(350, 210, 260, 60)} />}
        {ev.icon ? <MonSprite id={ev.icon} height={140} x={480} y={245} /> : ev.iconItem && <ItemIcon id={ev.iconItem} size={120} style={abs(420, 100)} />}
        <div class="center pre" style={{ ...abs(60, 285, 840, 90), fontSize: 23 }}>{ev.text}</div>
        {ev.choices.map((c, i) => (
          <Btn size={19} color={i === ev.choices.length - 1 && ev.choices.length > 1 ? '#a8a0b8' : '#b38ae0'} disabled={!(c.enabled?.(p) ?? true)}
            style={abs(100, 390 + i * 62, 760, 52)} onClick={() => { G.evResult = c.run(G.run!, p, G.run!.rng); save(); go('eventResult'); }}>{c.label}</Btn>
        ))}
      </div>
    </Screen>
  );
}

export function EventResultScreen() {
  const r = G.evResult!;
  const next = r.battle ? '겨뤄 보자!' : r.friend ? (r.guaranteed ? '함께 가자!' : '다가가 본다') : r.removeCard ? '버릴 카드 고르기' : '계속';
  const go_ = () => {
    if (r.battle) startBattle(r.battle, r.trainer ?? null, r.bonusItem ?? null);
    else if (r.friend) startFriend(r.friend, r.friendLevel!, !!r.guaranteed);
    else if (r.removeCard) { G.sel = 0; G.deckMode = 'remove'; G.deckBack = 'eventResult'; go('deck'); }
    else if (r.levelUp) { G.pending = []; queueLevelUp(me().lead, r.levelUp); G.afterPending = finishNode; runPending(); }
    else finishNode();
  };
  return (
    <Screen bg={bg()} dim={0.4}>
      <div class="panel" style={abs(160, 140, 960, 400)}>
        <Title y={20} size={34} w={960}>{G.ev!.title}</Title>
        <div class="center pre" style={{ ...abs(60, 90, 840, 180), fontSize: 25, display: 'grid', placeItems: 'center' }}>{r.text}</div>
        <Btn size={24} style={abs(350, 310, 260, 60)} onClick={go_}>{next}</Btn>
      </div>
    </Screen>
  );
}

export function FriendScreen() {
  useTicker();
  const bf = G.bf!, p = me(), d = bf.def;
  const legend = d.rarity === 3;
  const animating = performance.now() - G.snackAt < 900 / G.settings.speed;
  const snacks = Object.entries(p.bag).filter(([id]) => I(id).kind === 'snack');
  const msg = animating ? '...' : bf.last || (legend ? `반짝이는 빛과 함께 전설의 ${d.name}이(가) 나타났어요!` : `${d.name}이(가) 수줍게 이쪽을 보고 있어요.`);
  const cont = () => {
    if (!bf.joined) finishNode();
    else if (p.party.length < BALANCE.maxParty) { p.addFriend(d, bf.level); toast(`${d.name}이(가) 원정대에 들어왔어요!`); finishNode(); }
    else go('join');
  };
  const give = (snack: string | null) => { G.snackAt = performance.now(); bf.giveSnack(snack, p, G.run!.rng); refresh(); };
  return (
    <Screen bg={bg()} dim={0.1}>
      <div class="topbar"><span class="ol title-pink" style={{ fontSize: 26 }}>{legend ? '전설의 친구가 나타났어요!' : `새 친구 · ${G.run!.ch.name}`}</span></div>
      <img class="platform" src={`${A}ui/platform.png`} style={{ ...abs(470, 290, 340, 80), filter: legend ? 'sepia(1) hue-rotate(260deg) saturate(3)' : '' }} />
      {!bf.left && <MonSprite id={d.id} height={190} x={640} y={330} flip class={animating ? 'munch' : bf.joined ? 'happy' : ''} />}
      {bf.joined && !animating && <div class="hearts">♥ ♥ ♥</div>}
      <div class="panel" style={abs(380, 60, 520, 70)}>
        <div class="ol" style={{ ...abs(16, 4, 300, 34), fontSize: 26 }}>{d.name}</div>
        <div class="gold ol" style={{ ...abs(16, 4, 488, 34), fontSize: 22, textAlign: 'right' }}>Lv.{bf.level}</div>
        <div class="row" style={abs(16, 40, 200, 26)}><ElBadge el={d.el} h={24} /></div>
        <div style={{ ...abs(190, 40, 314, 26), fontSize: 16, textAlign: 'right' }}>떠날 확률 {Math.round(bf.leaveChance * 100)}%</div>
      </div>
      <div class="msgbox center pre" style={{ ...abs(240, 380, 800, 64), fontSize: 20 }}>{msg}</div>
      {!animating && (bf.joined || bf.left) && <Btn size={24} style={abs(510, 470, 260, 60)} onClick={cont}>계속</Btn>}
      {!animating && !bf.joined && !bf.left && <>
        <div class="ol" style={{ ...abs(40, 456, 600, 28), fontSize: 17 }}>간식 주기 (작은 쿠키는 이번에만 {BALANCE.freeSnacks}개 공짜)</div>
        {bf.freeCookies > 0 && <div style={abs(40, 488)}>
          <div class="tile clickable" style={{ width: 240, borderBottomColor: '#e0a860' }} onClick={() => give(null)}>
            <ItemIcon id="cookie" size={40} style={{ filter: 'saturate(.6)' }} /><div><div style={{ fontSize: 16 }}>작은 쿠키</div><div class="gold" style={{ fontSize: 15 }}>× {bf.freeCookies}</div></div>
          </div>
          <div class="ol" style={{ ...abs(130, 26, 104, 22), fontSize: 16, color: '#8ff0a4', textAlign: 'right', pointerEvents: 'none' }}>{Math.round(bf.chance(null) * 100)}%</div>
        </div>}
        {snacks.map(([id, n], i) => (
          <div style={abs(40 + (i + (bf.freeCookies > 0 ? 1 : 0)) * 250, 488)}>
            <ItemTile it={I(id)} count={n} w={240} onClick={() => give(id)} />
            <div class="ol" style={{ ...abs(130, 26, 104, 22), fontSize: 16, color: '#8ff0a4', textAlign: 'right', pointerEvents: 'none' }}>{Math.round(bf.chance(id) * 100)}%</div>
          </div>
        ))}
        {bf.freeCookies === 0 && !snacks.length && <div class="ol" style={{ ...abs(40, 494, 600, 30), fontSize: 19 }}>간식이 없어요... 놀아 주거나 노래를 불러 볼까요?</div>}
        <Btn size={19} color="#7fd09a" style={abs(1050, 460, 200, 54)} onClick={() => { bf.play(G.run!.rng); refresh(); }}>같이 놀기</Btn>
        <div class="ol center" style={{ ...abs(1050, 514, 200, 22), fontSize: 14 }}>친해짐↑ 떠남↑</div>
        <Btn size={19} color="#8fb8ff" style={abs(1050, 542, 200, 54)} onClick={() => { bf.sing(G.run!.rng); refresh(); }}>노래 불러 주기</Btn>
        <div class="ol center" style={{ ...abs(1050, 596, 200, 22), fontSize: 14 }}>떠남↓ 친해짐 조금↓</div>
        <Btn size={19} color="#a8a0b8" style={abs(1050, 630, 200, 54)} onClick={finishNode}>인사하고 가기</Btn>
      </>}
    </Screen>
  );
}

export function JoinScreen() {
  const bf = G.bf!, p = me();
  return (
    <Screen bg={bg()} dim={0.4}>
      <Title y={60}>원정대가 가득 찼어요!</Title>
      <Sub y={120}>{bf.def.name} (Lv.{bf.level})와(과) 함께 가려면 친구 한 명과 작별해야 해요</Sub>
      <img class="platform" src={`${A}ui/platform.png`} style={abs(520, 300, 240, 60)} />
      <MonSprite id={bf.def.id} height={150} x={640} y={330} flip />
      <div class="ol center" style={{ ...abs(0, 380, 1280, 30), fontSize: 22 }}>누구와 작별할까요?</div>
      <PartyStrip x={640 - 1.5 * 140} y={420} enabled={m => m !== p.lead}
        onPick={i => { const gone = p.party[i]; p.addFriend(bf.def, bf.level, gone); toast(`${gone.mon.name}와(과) 작별하고 ${bf.def.name}와(과) 함께하게 되었어요`); finishNode(); }} />
      <div class="ol center" style={{ ...abs(0, 548, 1280, 26), fontSize: 16 }}>대장 친구는 보낼 수 없어요</div>
      <Btn size={22} color="#a8a0b8" style={abs(490, 600, 300, 60)} onClick={finishNode}>{bf.def.name}에게 손 흔들기</Btn>
    </Screen>
  );
}

export function RestScreen() {
  const m = sel();
  const canUp = m.deck.some(k => !k.endsWith('+'));
  return (
    <Screen bg={bg()} dim={0.3}>
      <Title y={40} size={48}>쉼터</Title>
      <Sub y={100}>따뜻한 모닥불 앞에서 잠시 쉬어 가요. 하나를 골라요.</Sub>
      <PartyStrip x={640 - 1.5 * 140} y={150} highlight={G.sel} onPick={i => { G.sel = i; refresh(); }} />
      <div class="choice heal clickable lift" style={abs(220, 320, 400, 240)} onClick={() => { me().rest(); toast('푹 쉬었더니 다들 기운이 났어요!'); finishNode(); }}>
        <div class="ol" style={{ fontSize: 36, color: '#8ff0a4' }}>♨ 푹 쉬기</div>
        <div class="pre ol" style={{ fontSize: 20 }}>{`친구들 모두 HP ${BALANCE.restHeal * 100}% 회복\n지친 친구도 다시 일어나요`}</div>
      </div>
      <div class={`choice forget ${canUp ? 'clickable lift' : 'off'}`} style={abs(660, 320, 400, 240)}
        onClick={() => { if (canUp) { G.deckMode = 'upgrade'; G.deckBack = 'rest'; go('deck'); } }}>
        <div class="ol" style={{ fontSize: 36, color: '#ffe066' }}>✦ 카드 강화</div>
        <div class="pre ol" style={{ fontSize: 20 }}>{canUp ? `${m.mon.name}의 카드 1장을\n더 강하게 만들어요` : '강화할 카드가 없어요'}</div>
      </div>
    </Screen>
  );
}

export function DeckScreen() {
  const m = sel();
  const keys = [...new Set(m.deck)].sort((a, b) => card(a).el.localeCompare(card(b).el) || a.localeCompare(b));
  const title = G.deckMode === 'remove' ? `${m.mon.name}: 버릴 카드를 골라요` : G.deckMode === 'upgrade' ? `${m.mon.name}: 강화할 카드를 골라요` : `${m.mon.name}의 덱 (${m.deck.length}장)`;
  const pick = (k: string) => {
    if (G.deckMode === 'remove') { m.deck.splice(m.deck.indexOf(k), 1); toast(`${card(k).name}을(를) 덱에서 뺐어요`); }
    else if (G.deckMode === 'upgrade') { if (k.endsWith('+')) return; m.deck[m.deck.indexOf(k)] = upgradeKey(k); toast(`${card(upgradeKey(k)).name} 완성!`); }
    else return;
    G.deckMode = 'view';
    finishNode();
  };
  return (
    <Screen bg={bg()} dim={0.6}>
      <Title y={16} size={34}>{title}</Title>
      <div class="grid deck" style={abs(60, 80, 1160, 560)}>
        {keys.map(k => {
          const n = m.deck.filter(x => x === k).length;
          const blocked = G.deckMode === 'upgrade' && k.endsWith('+');
          return (
            <div class={`deck-card ${G.deckMode !== 'view' && !blocked ? 'pickable' : ''}`} onClick={() => pick(k)}>
              <Card c={G.deckMode === 'upgrade' && !blocked ? card(upgradeKey(k)) : card(k)} from={m.mon} zoom={150 / CARD_W} playable={!blocked} />
              {n > 1 && <span class="count ol">×{n}</span>}
            </div>
          );
        })}
      </div>
      {G.deckMode === 'upgrade' && <div class="ol center" style={{ ...abs(0, 612, 1280, 30), fontSize: 16 }}>강화된 모습으로 보여요</div>}
      <Btn color="#a8a0b8" style={abs(530, 652, 220, 54)} onClick={() => { G.deckMode = 'view'; go(G.deckBack); }}>{G.deckBack === 'map' ? '닫기' : '취소'}</Btn>
    </Screen>
  );
}

// ---------- after battle ----------

export function ResultScreen() {
  useTicker();
  const b = G.battle!, node = G.node!;
  const t = Math.min(1, elapsed() / 1.5);
  const boss = node.kind === NODE.Boss;
  return (
    <Screen bg={bg()} dim={0.45}>
      <Title y={30} size={50}>{boss ? `${b.trainer}이(가) 정신을 차렸어요!` : b.trainer ? `${b.trainer}에게 이겼어요!` : '이겼어요!'}</Title>
      {boss && <Sub y={92} size={24}>{G.run!.ch.badge}을(를) 되찾았어요!</Sub>}
      {G.results.map(({ m, r }, i) => {
        const p = m.mon, e0 = expTotal(p.level), e1 = expTotal(p.level + 1), up = r.to > r.from;
        return (
          <div class="panel" style={abs(210, 150 + i * 70, 860, 62)}>
            <MonSprite id={p.def.id} height={52} x={40} y={58} />
            <div class="ol" style={{ ...abs(80, 4, 220, 28), fontSize: 20 }}>{p.name}</div>
            <div style={{ ...abs(80, 32, 220, 24), fontSize: 15 }}>경험치 +{r.exp}{m.participated ? '' : ' (응원)'}</div>
            <div class={`ol ${up ? 'gold' : ''}`} style={{ ...abs(300, 0, 220, 62), fontSize: 22, lineHeight: '62px' }}>
              {up ? `Lv.${r.from} → Lv.${Math.round(r.from + (r.to - r.from) * t)}` : `Lv.${p.level}`}
            </div>
            <Bar frac={t < 1 ? t : (m.exp - e0) / Math.max(1, e1 - e0)} color="#8fb8ff" w={320} h={16} style={abs(520, 22)} />
          </div>
        );
      })}
      {G.battleBonus && <div class="ol center" style={{ ...abs(0, 160 + G.results.length * 70, 1280, 34), fontSize: 24, color: '#8ff0a4' }}>보너스: {I(G.battleBonus).name}을(를) 얻었어요!</div>}
      {t >= 1 && <Btn size={26} style={abs(530, 640, 220, 60)} onClick={() => { if (G.battleBonus) { me().addItem(G.battleBonus); G.battleBonus = null; } runPending(); }}>계속</Btn>}
    </Screen>
  );
}

export function LearnScreen() {
  const s = G.pending[0];
  const next = (add: boolean) => { if (add) s.m.deck.push(s.learn!.key); G.pending.shift(); runPending(); };
  return (
    <Screen bg={bg()} dim={0.45}>
      <Title y={50} size={40}>{s.m.mon.name}이(가) {s.learn!.name}을(를) 배웠어요!</Title>
      <Sub y={108} size={21}>이 카드는 앞으로의 카드 보상에 나와요. 지금 덱에도 넣을까요?</Sub>
      <Card c={s.learn!} from={s.m.mon} zoom={1.5} style={abs(505 / 1.5, 160 / 1.5)} />
      <Btn size={24} style={abs(350, 570, 270, 64)} onClick={() => next(true)}>덱에 넣기</Btn>
      <Btn size={24} color="#a8a0b8" style={abs(660, 570, 270, 64)} onClick={() => next(false)}>나중에</Btn>
    </Screen>
  );
}

export function GrowthScreen() {
  useTicker();
  const s = G.pending[0], from = G.growFrom!, to = s.grow!;
  const t = elapsed(), dur = 4;
  if (t >= dur && s.m.mon.def !== to) applyGrowth();
  if (t < dur) {
    const showNew = Math.sin(t * (1 + t * t * 1.4) * Math.PI) > 0;
    return (
      <Screen bg="title" dim={0.5}>
        <MonSprite id={(showNew ? to : from).id} height={250} x={640} y={470} style={{ filter: `brightness(0) invert(1) drop-shadow(0 0 ${10 + 10 * Math.sin(t * 6)}px #fff6a8)` }} />
        <Sub y={560} size={32}>어? {from.name}의 몸이 반짝반짝 빛나요...!</Sub>
      </Screen>
    );
  }
  return (
    <Screen bg="title" dim={0.25}>
      <MonSprite id={to.id} height={250} x={640} y={470} class="happy" />
      <Title y={520} size={34}>{from.name}이(가) {to.name}(으)로 자랐어요!</Title>
      <Btn size={26} style={abs(530, 630, 220, 60)} onClick={() => { G.pending.shift(); runPending(); }}>계속</Btn>
    </Screen>
  );
}

export function RewardScreen() {
  const lead = me().lead;
  return (
    <Screen bg={bg()} dim={0.45}>
      <Title y={50}>보상 1: 카드</Title>
      <Sub y={106}>대장 {lead.mon.name}이(가) 배운 카드 중 하나를 덱에 넣을 수 있어요</Sub>
      {G.reward.map((c, i) => (
        <div class="lift clickable" style={abs(640 - (G.reward.length * 290) / 2 + 20 + i * 290, 165)} onClick={() => { lead.deck.push(c.key); toItemReward(); }}>
          <Card c={c} from={lead.mon} zoom={250 / CARD_W} />
        </div>
      ))}
      <Btn color="#a8a0b8" style={abs(530, 560, 220, 54)} onClick={toItemReward}>넘어가기</Btn>
    </Screen>
  );
}

export function ItemRewardScreen() {
  return (
    <Screen bg={bg()} dim={0.45}>
      <Title y={50}>보상 2: 도구</Title>
      <Sub y={106}>하나를 골라 가방에 넣어요</Sub>
      {G.itemReward.map((it, i) => (
        <div class="panel clickable lift" style={abs(110 + i * 360, 170, 340, 340)} onClick={() => { me().addItem(it.id); toast(`${it.name}을(를) 가방에 넣었어요`); finishNode(); }}>
          <div style={{ ...abs(0, 0, 340, 8), background: TIER_COLORS[it.tier], borderRadius: '18px 18px 0 0' }} />
          <ItemIcon id={it.id} size={96} style={abs(122, 30)} />
          <div class="ol center" style={{ ...abs(0, 134, 340, 40), fontSize: 28 }}>{it.name}</div>
          <div class="center ol" style={{ ...abs(0, 172, 340, 26), fontSize: 17, color: TIER_COLORS[it.tier] }}>{TIER_NAMES[it.tier]} · {(dropChance(it) * 100).toFixed(2)}%</div>
          <div class="center" style={{ ...abs(20, 210, 300, 120), fontSize: 19 }}>{it.desc}</div>
        </div>
      ))}
      <Btn color="#a8a0b8" style={abs(530, 560, 220, 54)} onClick={finishNode}>넘어가기</Btn>
    </Screen>
  );
}

export function GameOverScreen() {
  return (
    <Screen bg={bg()} dim={0.6}>
      <Title y={200} size={52}>모두 지쳐서 잠들었어요...</Title>
      <Sub y={280} size={24}>{G.run!.ch.name}에서 쉬어 가요 · 마지막으로 저장한 곳에서 다시 할 수 있어요</Sub>
      <Btn size={22} style={abs(360, 380, 260, 62)} disabled={!readSave()} onClick={loadGame}>다시 도전</Btn>
      <Btn size={22} color="#a8a0b8" style={abs(660, 380, 260, 62)} onClick={toTitle}>메인 메뉴</Btn>
    </Screen>
  );
}

export function VictoryScreen() {
  const party = me().party;
  return (
    <Screen bg="title" dim={0.15}>
      <Title y={40} size={64}>몽글섬에 색이 돌아왔어요!</Title>
      <div class="panel story" style={abs(190, 130, 900, 130)}>{ENDING.map(t => <p>{t}</p>)}</div>
      {party.map((m, i) => {
        const x = 640 + (i - (party.length - 1) / 2) * 240;
        return (
          <>
            <MonSprite id={m.mon.def.id} height={160} x={x} y={470} class="happy" />
            <div class="ol center" style={{ ...abs(x - 120, 480, 240, 30), fontSize: 20 }}>{m.mon.name} Lv.{m.mon.level}</div>
          </>
        );
      })}
      <MonSprite id="meokgureum" height={110} x={1150} y={600} />
      <Btn size={24} style={abs(530, 600, 220, 60)} onClick={toTitle}>메인 메뉴</Btn>
    </Screen>
  );
}
