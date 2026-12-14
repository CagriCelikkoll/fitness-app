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
