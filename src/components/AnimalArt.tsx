import type { AnimalTier } from '../lib';

interface AnimalVisualProps {
  animal: AnimalTier;
  size?: 'sm' | 'md' | 'lg';
  unlocked?: boolean;
}

export function AnimalVisual({ animal, size = 'md', unlocked = true }: AnimalVisualProps) {
  return (
    <div
      className={`animal-art animal-art--emblem animal-art--${size} ${
        unlocked ? 'is-unlocked' : 'is-locked'
      }`}
      aria-hidden="true"
    >
      <span className="animal-art__emoji">{animal.emoji}</span>
    </div>
  );
}
