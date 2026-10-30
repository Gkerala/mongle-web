// Root: scales the 1280x720 stage to the window and shows the current screen.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BattleScreen } from './battle.tsx';
import * as S from './screens.tsx';
import { G, endTurn, useGame } from './state.ts';
import { STAGE_H, STAGE_W, setStage } from './stage.ts';

const SCREENS = {
  title: S.TitleScreen, settings: S.SettingsScreen, starter: S.StarterScreen, map: S.MapScreen, battle: BattleScreen,
  result: S.ResultScreen, learn: S.LearnScreen, growth: S.GrowthScreen, reward: S.RewardScreen, itemReward: S.ItemRewardScreen,
  bag: S.BagScreen, rest: S.RestScreen, deck: S.DeckScreen, event: S.EventScreen, eventResult: S.EventResultScreen,
  friend: S.FriendScreen, story: S.StoryScreen, book: S.BookScreen, join: S.JoinScreen, gameOver: S.GameOverScreen, victory: S.VictoryScreen,
};

function useFit() {
  const [k, setK] = useState(1);
  useEffect(() => {
    const fit = () => setK(Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  return k;
}

export function App() {
  const g = useGame();
  const k = useFit();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setStage(ref.current), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (g.screen === 'battle' && G.overlay === 'none' && (e.key === 'e' || e.key === 'E' || e.key === ' ')) endTurn(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const Screen = SCREENS[g.screen];
  const showToast = performance.now() - g.toastAt < 2500 && g.toast;
  return (
    <div class="stage" ref={ref} style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${k})` }}>
      <Screen key={g.screen} />
      {showToast && <div class="toast ol">{g.toast}</div>}
    </div>
  );
}
