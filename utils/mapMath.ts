export const clampScale = (value: number, min = 0.1, max = 5) =>
  Math.max(min, Math.min(max, value));

export const buildSvgRoomPath = (bounds: { x: number; y: number; width: number; height: number }) =>
  `M${bounds.x} ${bounds.y} H${bounds.x + bounds.width} V${bounds.y + bounds.height} H${bounds.x} Z`;

export const normalizeWheelDelta = (deltaY: number) =>
  Math.max(-1, Math.min(1, -deltaY * 0.001));

export const clampOffset = (
  offset: { x: number; y: number },
  bounds: { minX: number; maxX: number; minY: number; maxY: number }
) => ({
  x: Math.max(bounds.minX, Math.min(bounds.maxX, offset.x)),
  y: Math.max(bounds.minY, Math.min(bounds.maxY, offset.y))
});

export const getGridSpacing = (scale: number) =>
  (scale <= 0.5 ? 800 : scale <= 1 ? 400 : scale <= 2 ? 200 : 100);

export const computeZoomAnchor = ({
  scale,
  offset,
  deltaScale,
  anchor
}: {
  scale: number;
  offset: { x: number; y: number };
  deltaScale: number;
  anchor: { x: number; y: number };
}) => {
  const nextScale = clampScale(scale + deltaScale);
  const mapX = (anchor.x - offset.x) / scale;
  const mapY = (anchor.y - offset.y) / scale;
  const nextOffset = {
    x: anchor.x - mapX * nextScale,
    y: anchor.y - mapY * nextScale
  };
  return { scale: nextScale, offset: nextOffset };
};
