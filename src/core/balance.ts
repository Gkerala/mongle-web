// All balance knobs in one place (tuned with scripts/sim.ts).
export const BALANCE = {
  playerHpScale: 1.6,
  enemyHpScale: 1.25,
  enemyDamageScale: 1.15,
  bossHpScale: 1.6,
  healAfterWin: 0.15,
  restHeal: 0.5,
  expPerEnemyLevel: 80,
  expPerLevel: 20, // EXP to go from level L to L+1 = L * expPerLevel
  maxEnergy: 3,
  handSize: 5,
  itemCost: 1,
  maxParty: 3, // per player
  maxPlayers: 4,
  coopEnemyHp: 1.5, // enemy HP +150% per extra player
  freeSnacks: 3,
  legendChance: 0.04,
  stab: 1.2, // card element matches the friend's element
};
