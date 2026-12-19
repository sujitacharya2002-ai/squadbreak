/** Column counts for virtualized player/legend card grids. */
export function getVirtualCardColumnCount(width: number): number {
  if (width <= 0) return 3;
  if (width < 420) return 2;
  if (width < 640) return 3;
  if (width < 900) return 4;
  if (width < 1100) return 5;
  if (width < 1360) return 6;
  if (width < 1600) return 7;
  return 8;
}

/** Keep a full card row visible inside short modal grids. */
export function fitVirtualCardColumnWidth(
  containerWidth: number,
  containerHeight: number,
  columnCount: number,
  gap: number
): number {
  const raw = Math.max(
    72,
    (Math.max(containerWidth, 320) - 24 - gap * (columnCount - 1)) / columnCount
  );
  if (containerHeight > 0 && containerHeight < 220) {
    const maxByHeight = Math.max(64, Math.floor(((containerHeight - 10) * 5) / 7));
    return Math.min(raw, maxByHeight);
  }
  return raw;
}
