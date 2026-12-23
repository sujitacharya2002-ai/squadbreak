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
  if (containerHeight > 0 && containerHeight < 340) {
    const maxByHeight = Math.max(64, Math.floor(((containerHeight - 12) * 5) / 7));
    return Math.min(raw, maxByHeight);
  }
  return raw;
}

/** Fixed number of player/legend cards displayed per page in picker modals. */
export const PLAYERS_PER_PAGE = 20;

export type PaginationSlot = number | 'ellipsis';

/** Build a compact, stable list of page numbers with ellipsis gaps. */
export function getPaginationSlots(currentPage: number, totalPages: number): PaginationSlot[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 3) {
    return [1, 2, 3, 4, 'ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 2) {
    return [1, 'ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

