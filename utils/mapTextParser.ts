type LandmarkInput = {
  text: string;
  locationName?: string;
  currentPos: { x: number; y: number };
  floor: number;
};

type DynamicLandmark = {
  name: string;
  type: string;
  coordinates: { x: number; y: number };
  radius: number;
  description: string;
  floor: number;
  source: 'dynamic';
  lastSeenAt: number;
};

export const parseTextToLandmarks = ({
  text,
  locationName,
  currentPos,
  floor
}: LandmarkInput): DynamicLandmark[] => {
  const results: DynamicLandmark[] = [];
  const now = Date.now();
  const inFountain = text.includes('喷泉广场') || (locationName ? locationName.includes('喷泉') : false);
  if (inFountain) {
    results.push({
      name: '喷泉',
      type: 'LANDMARK',
      coordinates: { x: currentPos.x, y: currentPos.y },
      radius: 120,
      description: '由文本解析生成的喷泉地标。',
      floor,
      source: 'dynamic',
      lastSeenAt: now
    });
  }
  if (text.includes('商店')) {
    results.push({
      name: '商店',
      type: 'SHOP',
      coordinates: { x: currentPos.x, y: currentPos.y - 200 },
      radius: 90,
      description: '由文本解析生成的商店地标。',
      floor,
      source: 'dynamic',
      lastSeenAt: now
    });
  }
  return results;
};
