import type { AnimalTier } from '../lib';

const EDITORIAL_IMAGES: Record<string, string> = {
  'grey-wolf': '/images/animal-wolf.jpg',
  'silverback-gorilla': '/images/animal-gorilla.jpg',
  'grizzly-bear': '/images/animal-bear.jpg',
  'polar-bear': '/images/animal-bear.jpg',
};

export function getAnimalImage(animalId: string): string | null {
  return EDITORIAL_IMAGES[animalId] ?? null;
}

interface AnimalVisualProps {
  animal: AnimalTier;
  size?: 'sm' | 'md' | 'lg';
  unlocked?: boolean;
}

export function AnimalVisual({ animal, size = 'md', unlocked = true }: AnimalVisualProps) {
  const img = getAnimalImage(animal.id);

  if (img) {
    return (
      <div
        className={`animal-art animal-art--${size} ${unlocked ? 'is-unlocked' : 'is-locked'}`}
        aria-hidden="true"
      >
        <img src={img} alt="" loading="lazy" />
        <span className="animal-art__badge">{animal.emoji}</span>
      </div>
    );
  }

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
