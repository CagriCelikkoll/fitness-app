/**
 * Odak ekranında yana kaydırma (v4.1 Bölüm 2) — saf karar. Jest ve
 * animasyon `src/components/FocusSwipe.tsx`'te.
 *
 * - Sola kaydırma (dx < 0) → sonraki hareket, sağa → önceki.
 * - Geçiş: ekran genişliğinin `distanceRatio`'su kadar sürükleme ya da
 *   aynı yöne hızlı fırlatma. Yarıda bırakılırsa geri yaylanır.
 * - İlk / son harekette o yöne gidilmez: içerik lastik gibi az kayar.
 *
 * Fonksiyonlar UI iş parçacığında da çalışıyor ('worklet'); testte düz
 * fonksiyon.
 */

export const FOCUS_SWIPE = {
  /** Jest bu kadar yatay kaymadan başlamaz (px): dokunuşlar ve girişler bozulmasın */
  activeOffsetX: 20,
  /** Önce bu kadar dikey kayarsa jest iptal (px): dikey kaydırma bozulmasın */
  failOffsetY: 12,
  /** Ekran genişliğine oranla geçiş mesafesi */
  distanceRatio: 0.28,
  /** Fırlatma hızı (px/s) */
  velocity: 650,
  /** Fırlatmada en az sürükleme (px) */
  minFlingDistance: 30,
  /** Lastik: kenarda kayma en fazla genişliğin bu oranına yaklaşır */
  rubberRatio: 0.4,
} as const;

/**
 * Dikey kaydırma geçiş jestinin kararını beklesin mi. iOS'ta evet:
 * UIScrollView'ın pan tanıyıcısı yatay harekette de ~10 pt'de başlıyor ve
 * 20 px'lik geçiş jestini iptal ediyor (cihazda içerik hiç kıpırdamıyordu).
 * Android'de dikey ScrollView yalnızca dikey harekette dokunuşu alıyor;
 * orada ilişki kurulmaz.
 */
export function locksVerticalScroll(os: string): boolean {
  return os === 'ios';
}

/** Kenarda lastik: sürükleme büyüdükçe kayma azalarak artar */
export function rubberBand(dx: number, width: number): number {
  'worklet';
  if (width <= 0 || dx === 0) return 0;
  const limit = width * FOCUS_SWIPE.rubberRatio;
  const x = Math.abs(dx);
  const shifted = (1 - 1 / ((x * 0.55) / limit + 1)) * limit;
  return dx < 0 ? -shifted : shifted;
}

/** Sürüklerken içeriğin kayması: gidilebilen yönde parmağı izler, değilse lastik */
export function dragOffset(dx: number, canPrev: boolean, canNext: boolean, width: number): number {
  'worklet';
  if ((dx > 0 && !canPrev) || (dx < 0 && !canNext)) return rubberBand(dx, width);
  return dx;
}

/** Bırakınca: 1 sonraki, -1 önceki, 0 yerine dön */
export function swipeDirection(
  dx: number,
  vx: number,
  width: number,
  canPrev: boolean,
  canNext: boolean
): -1 | 0 | 1 {
  'worklet';
  if (dx === 0) return 0;
  // Ters yöne hızlı geri çekme: vazgeçti
  if (Math.abs(vx) > FOCUS_SWIPE.velocity && Math.sign(vx) !== Math.sign(dx)) return 0;
  const far = Math.abs(dx) > width * FOCUS_SWIPE.distanceRatio;
  const fling = Math.abs(vx) > FOCUS_SWIPE.velocity && Math.abs(dx) > FOCUS_SWIPE.minFlingDistance;
  if (!far && !fling) return 0;
  if (dx < 0) return canNext ? 1 : 0;
  return canPrev ? -1 : 0;
}
