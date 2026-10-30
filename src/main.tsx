import { options, render } from 'preact';
import { App } from './ui/app.tsx';
import './style.css';

// Korean particles: "모찌이(가)" -> "모찌가", "불씨(으)로" -> "불씨로", picked from the last syllable's final consonant.
const PAIRS: Record<string, [string, string]> = { '이(가)': ['이', '가'], '을(를)': ['을', '를'], '은(는)': ['은', '는'], '와(과)': ['과', '와'], '(으)로': ['으로', '로'], '이에요(예요)': ['이에요', '예요'] };
const josa = (s: string) => s.replace(/([가-힣])(이\(가\)|을\(를\)|은\(는\)|와\(과\)|\(으\)로|이에요\(예요\))/g, (_, ch: string, p: string) => {
  const fin = (ch.charCodeAt(0) - 0xac00) % 28;
  const has = p === '(으)로' ? fin !== 0 && fin !== 8 : fin !== 0;
  return ch + PAIRS[p][has ? 0 : 1];
});
const prev = options.vnode;
options.vnode = v => {
  const p = v.props as { children?: unknown };
  if (typeof v.type === 'string' && p.children != null) {
    if (typeof p.children === 'string') p.children = josa(p.children);
    else if (Array.isArray(p.children) && p.children.some(c => typeof c === 'string')) {
      // JSX splits "{name}이(가)" into separate strings; join neighbours so the particle sees the name.
      const out: unknown[] = [];
      for (const c of p.children) {
        const prim = typeof c === 'string' || typeof c === 'number';
        if (prim && typeof out[out.length - 1] === 'string') out[out.length - 1] += String(c);
        else out.push(prim ? String(c) : c);
      }
      p.children = out.map(c => (typeof c === 'string' ? josa(c) : c));
    }
  }
  prev?.(v);
};

render(<App />, document.getElementById('app')!);

// Dev console hooks for jumping to screens while testing (not in production builds).
if (import.meta.env.DEV) void Promise.all([import('./ui/state.ts'), import('./core/data.ts'), import('./core/events.ts')]).then(([state, data, events]) => Object.assign(window, { state, data, events }));
