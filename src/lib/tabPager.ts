/**
 * Kaydırılabilir sekmeler ve alt çubuktaki hap (v4.1 Bölüm 1) — saf hesap.
 * Görünüm `src/components/PagerTabs.tsx` ve `FloatingTabBar.tsx`.
 *
 * Konum (`position`) sayfa cinsinden: 0 ilk sekme, 1,5 ikinci ile üçüncü
 * sekmenin ortası. Sayfalar kaydırılırken `PagerView`'dan, hap
 * sürüklenirken parmaktan gelir; hap bu konumu çizer.
 *
 * Fonksiyonlar UI iş parçacığında da çalışıyor ('worklet'); testte düz
 * fonksiyon.
 */

export const TAB_PILL = {
  /** Hapın sekme hücresinin kenarlarından boşluğu (px) */
  inset: 4,
  /** Dikey boşluk (px): 64 yüksek çubukta 52 yüksek hap */
  insetY: 6,
  radius: 18,
  /** Hap zemininin opaklığı (aktif sekme renginde) */
  alpha: 0.16,
  /** Sürükleme bu kadar yatay kaymadan başlamaz (px): sekme dokunuşları bozulmasın */
  dragActiveOffsetX: 8,
  /** Önce bu kadar dikey kayarsa sürükleme iptal (px) */
  dragFailOffsetY: 16,
} as const;

/** Konumu [0, count-1] aralığında tut */
export function clampPosition(position: number, count: number): number {
  'worklet';
  if (count <= 1) return 0;
  return Math.min(Math.max(position, 0), count - 1);
}

/** Hapın soldan kayması (px) */
export function pillLeft(position: number, barWidth: number, count: number): number {
  'worklet';
  if (count <= 0 || barWidth <= 0) return 0;
  return clampPosition(position, count) * (barWidth / count) + TAB_PILL.inset;
}

/** Hapın genişliği (px) */
export function pillWidth(barWidth: number, count: number): number {
  'worklet';
  if (count <= 0 || barWidth <= 0) return 0;
  return Math.max(barWidth / count - TAB_PILL.inset * 2, 0);
}

/**
 * Hap sürüklenirken: tutulduğu yerden parmak kadar kayar (bir sekme
 * genişliği = 1 sayfa); uçlarda durur.
 */
export function dragPosition(start: number, dx: number, barWidth: number, count: number): number {
  'worklet';
  if (count <= 0 || barWidth <= 0) return clampPosition(start, count);
  return clampPosition(start + dx / (barWidth / count), count);
}

/** Bırakınca oturulacak sekme: en yakın */
export function nearestTab(position: number, count: number): number {
  'worklet';
  return Math.round(clampPosition(position, count));
}
