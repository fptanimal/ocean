export type GameState = 'START' | 'PLAYING' | 'END';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type ItemType = 'trash' | 'animal' | 'oil';

export interface GameItem {
  id: string;
  x: number;
  y: number;
  type: ItemType;
  label: string;
  weight: number; // 1 = light, 3 = heavy
  points: number;
  radius: number;
  color: string;
  isCaught: boolean;
  velocityX?: number; // For moving animals
}

export interface LevelConfig {
  trashCount: number;
  animalCount: number;
  oilCount: number;
  hookSpeed: number;
  swingSpeed: number;
  moveAnimals: boolean;
  catchRadiusMultiplier: number;
}
