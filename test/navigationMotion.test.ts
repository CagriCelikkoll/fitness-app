import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { STACK_ANIMATION, STACK_FULL_SCREEN_GESTURE, modalAnimation } from '@/lib/navigationMotion';

const layout = readFileSync('app/_layout.tsx', 'utf8');

describe('yığın geçişleri (v4.1 Bölüm 3)', () => {
  it('iOS kayma geçişi ve her yerden geri kaydırma bütün yığında', () => {
    expect(STACK_ANIMATION).toBe('ios_from_right');
    expect(STACK_FULL_SCREEN_GESTURE).toBe(true);
    expect(layout).toContain('animation: STACK_ANIMATION');
    expect(layout).toContain('fullScreenGestureEnabled: STACK_FULL_SCREEN_GESTURE');
  });

  it('modal ekranlar alttan: Android alttan kayma, iOS kendi sayfası', () => {
    expect(modalAnimation('android')).toBe('slide_from_bottom');
    expect(modalAnimation('ios')).toBe('default');
    const modals = layout.match(/presentation: 'modal'/g) ?? [];
    const animated = layout.match(/presentation: 'modal',\s*animation: modalAnimation\(Platform\.OS\)/g) ?? [];
    expect(modals.length).toBeGreaterThan(0);
    expect(animated.length).toBe(modals.length);
  });

  it('geri kaydırması kapalı 4 ekran aynı kaldı', () => {
    for (const name of ['session/active', 'session/summary', 'onboarding', 'consent']) {
      const block = layout.split(`name="${name}"`)[1]?.split('<Stack.Screen')[0] ?? '';
      expect(block, name).toContain('gestureEnabled: false');
    }
  });
});

describe('hafif hareketler', () => {
  const read = (f: string) => readFileSync(`src/components/ui/${f}`, 'utf8');

  it('kart ve liste satırı kısa giriş animasyonuyla', () => {
    expect(read('Card.tsx')).toContain('entering={ENTER_CARD}');
    expect(read('ListRow.tsx')).toContain('entering={ENTER_ROW}');
  });

  it('düğmeler basınca küçülüyor; kendi onPressIn / onPressOut işleyicileri korunuyor', () => {
    for (const f of ['Buttons.tsx', 'IconButton.tsx', 'Card.tsx']) {
      const src = read(f);
      expect(src, f).toContain('usePressScale(');
      expect(src, f).toContain('onPressIn?.(e)');
      expect(src, f).toContain('onPressOut?.(e)');
    }
  });

  it('abartısız: kısa süreler, küçük ölçek', () => {
    const motion = read('motion.tsx');
    expect(motion).toMatch(/cardMs: 2\d\d,/);
    expect(motion).toMatch(/buttonScale: 0\.9[5-9],/);
  });
});
