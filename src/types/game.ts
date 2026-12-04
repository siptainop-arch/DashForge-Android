export type GameScreen = 'MENU' | 'PLAYING' | 'GARAGE' | 'EDITOR';

export type VehicleMode = 'cube' | 'ship' | 'wave';

export type ObjectType =
  | 'block'
  | 'slab'
  | 'spike'
  | 'spike_down'
  | 'saw'
  | 'pad_yellow'
  | 'pad_pink'
  | 'orb_yellow'
  | 'orb_cyan'
  | 'portal_cube'
  | 'portal_ship'
  | 'portal_wave'
  | 'portal_gravity_flip'
  | 'portal_gravity_normal'
  | 'portal_speed_1x'
  | 'portal_speed_15x'
  | 'portal_speed_2x'
  | 'coin';

export interface LevelObject {
  id: string;
  type: ObjectType;
  /** Grid X coordinate in 40px tiles from start */
  gx: number;
  /** Grid Y coordinate in 40px tiles above floor (0 = resting on floor) */
  gy: number;
}

export interface LevelTheme {
  bgTop: string;
  bgBottom: string;
  gridColor: string;
  groundFill: string;
  groundLine: string;
  blockFill: string;
  blockStroke: string;
  accent: string;
}

export type LevelDifficulty = 'Easy' | 'Normal' | 'Hard' | 'Insane' | 'Custom';

export interface LevelDefinition {
  id: string;
  name: string;
  subtitle: string;
  difficulty: LevelDifficulty;
  stars: number;
  bpm: number;
  synthKey: number;
  theme: LevelTheme;
  objects: LevelObject[];
  lengthTiles: number;
  isCustom?: boolean;
}

export type TrailStyle = 'solid' | 'dots' | 'pulse';

export interface PlayerCustomization {
  cubeSkin: number;
  shipSkin: number;
  primaryColor: string;
  secondaryColor: string;
  trailStyle: TrailStyle;
}

export interface LevelStats {
  bestPercent: number;
  practiceBestPercent: number;
  attempts: number;
  completed: boolean;
  coins: string[];
}

export interface SaveData {
  progress: Record<string, LevelStats>;
  customization: PlayerCustomization;
  customLevels: LevelDefinition[];
  muted: boolean;
  volume: number;
}

export interface CheckpointSnapshot {
  x: number;
  y: number;
  vy: number;
  rotation: number;
  mode: VehicleMode;
  gravityDir: 1 | -1;
  speedMultiplier: number;
  collectedCoins: string[];
  triggeredOrbs: string[];
}
