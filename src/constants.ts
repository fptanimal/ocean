import { Difficulty, LevelConfig } from "./types";

export const LEVELS: Record<Difficulty, LevelConfig> = {
  easy: {
    trashCount: 12,
    animalCount: 4,
    oilCount: 0,
    hookSpeed: 5, // Slower hook drop/pull
    swingSpeed: 0.02, // Slower swing
    moveAnimals: false,
    catchRadiusMultiplier: 2.0, // Easy to catch
  },
  medium: {
    trashCount: 15,
    animalCount: 8,
    oilCount: 2,
    hookSpeed: 10,
    swingSpeed: 0.04,
    moveAnimals: true,
    catchRadiusMultiplier: 1.0,
  },
  hard: {
    trashCount: 20,
    animalCount: 12,
    oilCount: 5,
    hookSpeed: 20, // Super fast hook
    swingSpeed: 0.08, // Super fast swing
    moveAnimals: true,
    catchRadiusMultiplier: 0.8, // Harder to catch
  },
};

export const TRASH_TYPES = [
  { label: 'Bottle', color: '#60a5fa', points: 10, weight: 1, radius: 15 },
  { label: 'Can', color: '#94a3b8', points: 15, weight: 1.5, radius: 12 },
  { label: 'Tire', color: '#334155', points: 50, weight: 4, radius: 25 },
  { label: 'Boot', color: '#78350f', points: 20, weight: 2, radius: 18 },
];

export const ANIMAL_TYPES = [
  { label: 'Fish', color: '#f87171', points: -50, weight: 1, radius: 15 },
  { label: 'Turtle', color: '#4ade80', points: -100, weight: 2, radius: 22 },
];

export const OIL_WASTE = { label: 'Oil', color: '#111827', points: 30, weight: 3, radius: 20 };
