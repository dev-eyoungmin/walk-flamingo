import { requireOptionalNativeModule } from 'expo-modules-core';

/** The iOS-only GameCenter native module (ios/GameCenterModule.swift). */
export interface GameCenterNative {
  /** Signs the local player in (once per launch); resolves whether they are signed in. */
  authenticate(): Promise<boolean>;
  isAuthenticated(): boolean;
  submitScore(leaderboardId: string, value: number): Promise<void>;
  /** Opens one leaderboard, or the leaderboards list for null. */
  showLeaderboard(leaderboardId: string | null): Promise<void>;
}

/** Null on Android, web and any build without the module linked. */
export default requireOptionalNativeModule<GameCenterNative>('GameCenter');
