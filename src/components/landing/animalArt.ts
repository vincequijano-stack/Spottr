export interface AnimalArtwork {
  webp: string;
  fallback: string;
  width: number;
  height: number;
}

/**
 * Single source of truth for tier artwork.
 * To add artwork for another tier later, drop `public/images/animals/{id}.webp`
 * and add its id to this map.
 */
export const ANIMAL_ARTWORK_MAP: Readonly<Record<string, AnimalArtwork>> = {
  'grey-wolf': {
    webp: '/images/animals/grey-wolf.webp',
    fallback: '/images/animal-wolf.jpg',
    width: 800,
    height: 800,
  },
  'silverback-gorilla': {
    webp: '/images/animals/silverback-gorilla.webp',
    fallback: '/images/animal-gorilla.jpg',
    width: 800,
    height: 800,
  },
  'grizzly-bear': {
    webp: '/images/animals/grizzly-bear.webp',
    fallback: '/images/animal-bear.jpg',
    width: 800,
    height: 800,
  },
};

export function getAnimalArtwork(tierId: string): AnimalArtwork | null {
  return ANIMAL_ARTWORK_MAP[tierId] ?? null;
}
