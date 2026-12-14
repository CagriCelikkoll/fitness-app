/**
 * Yığın geçişleri (v4.1 Bölüm 3) — saf. Kullanım `app/_layout.tsx`.
 *
 * - Ekranlar: iOS'un kendi kayma geçişi. `ios_from_right` iOS'ta zaten
 *   varsayılan, Android'de iOS benzeri kayma (eski: Android'in soluklaşarak
 *   büyüme geçişi).
 * - Geri: iOS'ta ekranın her yerinden sağa kaydırma
 *   (`fullScreenGestureEnabled`). `gestureEnabled: false` olan ekranlarda
 *   (antrenman, özet, karşılama, rıza) kapalı kalır.
 * - Modal ekranlar alttan açılır: iOS'ta kendi sayfa görünümü, Android'de
 *   alttan kayma.
 */

export const STACK_ANIMATION = 'ios_from_right' as const;

export const STACK_FULL_SCREEN_GESTURE = true;

export function modalAnimation(os: string): 'slide_from_bottom' | 'default' {
  return os === 'android' ? 'slide_from_bottom' : 'default';
}
