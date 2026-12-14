import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { FOCUS_SWIPE, dragOffset, locksVerticalScroll, rubberBand, swipeDirection } from '@/lib/focusSwipe';
import { hapticCall } from '@/lib/haptics';

const W = 400;

describe('odakta yana kaydırma: karar', () => {
  it('sola uzun sürükleme sonraki, sağa önceki', () => {
    expect(swipeDirection(-150, 0, W, true, true)).toBe(1);
    expect(swipeDirection(150, 0, W, true, true)).toBe(-1);
  });

  it('kısa ve yavaş sürükleme: geri yaylanır', () => {
    expect(swipeDirection(-60, -100, W, true, true)).toBe(0);
    expect(swipeDirection(60, 100, W, true, true)).toBe(0);
  });

  it('kısa ama hızlı fırlatma geçer; çok kısa fırlatma geçmez', () => {
    expect(swipeDirection(-50, -1200, W, true, true)).toBe(1);
    expect(swipeDirection(50, 1200, W, true, true)).toBe(-1);
    expect(swipeDirection(-10, -1200, W, true, true)).toBe(0);
  });

  it('uzun sürükleyip ters yöne hızla geri çekerse vazgeçer', () => {
    expect(swipeDirection(-200, 1200, W, true, true)).toBe(0);
  });

  it('ilk harekette önceye, son harekette sonraya geçilmez', () => {
    expect(swipeDirection(200, 0, W, false, true)).toBe(0);
    expect(swipeDirection(-200, 0, W, true, false)).toBe(0);
    expect(swipeDirection(-200, 0, W, false, false)).toBe(0);
  });
});

describe('odakta yana kaydırma: sürükleme ve lastik', () => {
  it('gidilebilen yönde parmağı birebir izler', () => {
    expect(dragOffset(-120, true, true, W)).toBe(-120);
    expect(dragOffset(90, true, false, W)).toBe(90);
  });

  it('kenarda lastik: yönü korur, daha az kayar, sınırı aşmaz', () => {
    const a = dragOffset(100, false, true, W);
    const b = dragOffset(300, false, true, W);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(100);
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThan(W * FOCUS_SWIPE.rubberRatio);
    expect(dragOffset(-100, true, false, W)).toBeCloseTo(-a);
  });

  it('lastik sıfırda ve genişlik yokken 0', () => {
    expect(rubberBand(0, W)).toBe(0);
    expect(rubberBand(50, 0)).toBe(0);
  });
});

describe('odakta yana kaydırma: titreşim ve bağlantı', () => {
  it('geçiş titreşimi en hafif; ayar kapalıysa yok', () => {
    expect(hapticCall('exerciseSwipe', 'android', true)).toEqual({ api: 'androidHaptics', type: 'clock-tick' });
    expect(hapticCall('exerciseSwipe', 'ios', true)).toEqual({ api: 'impact', style: 'light' });
    expect(hapticCall('exerciseSwipe', 'android', false)).toBeNull();
    expect(hapticCall('exerciseSwipe', 'ios', false)).toBeNull();
  });

  it('jest yalnızca yatay ve eşikten sonra; dikeyde iptal; set şeridi hariç', () => {
    const src = readFileSync('src/components/FocusSwipe.tsx', 'utf8');
    expect(src).toContain('.activeOffsetX(');
    expect(src).toContain('.failOffsetY(');
    expect(src).toContain('.requireExternalGestureToFail(exclusion)');
    const active = readFileSync('app/session/active.tsx', 'utf8');
    expect(active).toContain('<FocusSwipe');
    expect(active).toMatch(/<FocusSwipeExclusion>\s*<ScrollView\s+horizontal/);
    // Hareket değişimi elle geçişle aynı yoldan: dinlenme sonrası otomatik geçiş iptal
    expect(active).toContain('onChange={goToExercise}');
  });
});

describe('odakta yana kaydırma: iOS dikey kaydırma kilidi', () => {
  const src = readFileSync('src/components/FocusSwipe.tsx', 'utf8');
  const active = readFileSync('app/session/active.tsx', 'utf8');

  it('yalnızca iOS: dikey kaydırma geçiş jestinin kararını bekler', () => {
    expect(locksVerticalScroll('ios')).toBe(true);
    expect(locksVerticalScroll('android')).toBe(false);
    expect(src).toContain('SCROLL_LOCK ? g.blocksExternalGesture(scroll) : g');
  });

  it('odak içeriğinin dikey ScrollView\'ı gesture-handler\'a tanıtılıyor', () => {
    expect(active).toMatch(/<FocusSwipeScroll>\s*<ScrollView\s+className="flex-1"/);
    expect(src).toMatch(/export function FocusSwipeScroll[\s\S]*<GestureDetector gesture=\{ctx\.scroll\}>/);
  });

  it('set şeridi hariç tutma ve kaydırma kilidi ayrı jestler', () => {
    expect(src).toContain('<GestureDetector gesture={ctx.exclusion}>');
    expect(src).toContain('.requireExternalGestureToFail(exclusion)');
  });
});
