import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { hapticCall } from '@/lib/haptics';
import { TAB_PILL, clampPosition, dragPosition, nearestTab, pillLeft, pillWidth } from '@/lib/tabPager';
import { visibleTabs } from '@/lib/tabRoutes';

const BAR = 350;

describe('alt çubuk hapı: konum hesabı', () => {
  it('konum sekme hücresine oturuyor; ara konumda iki sekme arasında', () => {
    expect(pillLeft(0, BAR, 5)).toBe(TAB_PILL.inset);
    expect(pillLeft(2, BAR, 5)).toBe(2 * 70 + TAB_PILL.inset);
    expect(pillLeft(1.5, BAR, 5)).toBe(1.5 * 70 + TAB_PILL.inset);
    expect(pillWidth(BAR, 5)).toBe(70 - TAB_PILL.inset * 2);
  });

  it('uçlarda dışarı taşmıyor; ölçüm yokken 0', () => {
    expect(pillLeft(-0.4, BAR, 5)).toBe(TAB_PILL.inset);
    expect(pillLeft(4.6, BAR, 5)).toBe(4 * 70 + TAB_PILL.inset);
    expect(pillLeft(1, 0, 5)).toBe(0);
    expect(pillWidth(0, 5)).toBe(0);
    expect(clampPosition(3, 1)).toBe(0);
  });

  it('sürükleme: bir sekme genişliği bir sayfa, uçlarda durur', () => {
    expect(dragPosition(1, 70, BAR, 5)).toBe(2);
    expect(dragPosition(1, -35, BAR, 5)).toBe(0.5);
    expect(dragPosition(0, -200, BAR, 5)).toBe(0);
    expect(dragPosition(4, 500, BAR, 5)).toBe(4);
  });

  it('bırakınca en yakın sekme', () => {
    expect(nearestTab(1.4, 5)).toBe(1);
    expect(nearestTab(1.6, 5)).toBe(2);
    expect(nearestTab(-1, 5)).toBe(0);
    expect(nearestTab(9, 5)).toBe(4);
  });

  it('hap yerine oturunca hafif tık; titreşim kapalıysa yok', () => {
    expect(hapticCall('tabSwitch', 'ios', true)).toEqual({ api: 'impact', style: 'light' });
    expect(hapticCall('tabSwitch', 'android', true)).toEqual({ api: 'androidHaptics', type: 'clock-tick' });
    expect(hapticCall('tabSwitch', 'ios', false)).toBeNull();
  });
});

describe('kaydırılabilir sekmeler: bağlantı', () => {
  const layout = readFileSync('app/(tabs)/_layout.tsx', 'utf8');
  const pager = readFileSync('src/components/PagerTabs.tsx', 'utf8');
  const bar = readFileSync('src/components/FloatingTabBar.tsx', 'utf8');

  it('sekmeler PagerTabs ile; alt çubuk FloatingTabBar', () => {
    expect(layout).toContain('<PagerTabs');
    expect(layout).toContain('tabBar={(props) => <FloatingTabBar {...props} />}');
    expect(layout).not.toMatch(/from 'expo-router'/);
  });

  it('üyeliğe göre görünmeyen sekme navigatörden çıkarılıyor (sayfa = çubuktaki sekme)', () => {
    expect(layout).toContain("<PagerTabs.Protected guard={tabs.includes('gym')}>");
    expect(layout).toContain("<PagerTabs.Protected guard={tabs.includes('exercises')}>");
    expect(layout).not.toContain('href:');
    // tabRoutes aynı: her durumda 5 sekme, Salon ↔ Hareketler
    expect(visibleTabs(true)).toEqual(['index', 'gym', 'workout', 'progress', 'settings']);
    expect(visibleTabs(false)).toEqual(['index', 'workout', 'exercises', 'progress', 'settings']);
  });

  it('bütün rota adları tanımlı', () => {
    for (const name of ['index', 'gym', 'workout', 'exercises', 'progress', 'settings']) {
      expect(layout, name).toContain(`name="${name}"`);
    }
  });

  it('navigatör expo-router\'ın kendi react-navigation kopyasıyla kuruluyor', () => {
    expect(pager).toContain("from 'expo-router/build/react-navigation/native'");
    expect(pager).not.toMatch(/from '@react-navigation\//);
    expect(pager).toContain('useNavigationBuilder');
    expect(pager).toContain('TabRouter');
  });

  it('sayfalar ve çubuk aynı listeden (state.routes); dokunma ve kaydırma aynı sekme durumunu yazıyor', () => {
    expect(pager).toContain('{state.routes.map((route, i) => {');
    expect(bar).toContain('{state.routes.map((route, i) => {');
    expect(pager).toContain('pager.current?.setPage(state.index)');
    expect(pager).toContain('TabActions.jumpTo(route.name, route.params)');
    expect(bar).toContain("navigation.emit({ type: 'tabPress'");
  });

  it('hap sürüklenirken sayfa kaydırması konumu yazmıyor; bırakınca yaylanıp sekmeye geçiyor', () => {
    expect(pager).toContain('if (!pillDriving.value) position.value = e.position + e.offset;');
    expect(bar).toContain('position.value = withSpring(target, SETTLE);');
    expect(bar).toContain('scheduleOnRN(settle, target);');
    expect(bar).toContain("haptic('tabSwitch', on);");
  });

  it('Reanimated bileşenlerine className yok, cssInterop yok', () => {
    for (const src of [pager, bar]) {
      expect(src).not.toMatch(/<Animated(PagerView|\.\w+)\b[^>]*\bclassName=/s);
      expect(src).not.toMatch(/\bcssInterop\s*\(/);
    }
  });
});

describe('sürüm', () => {
  it('pager-view native paket: 0.14.0 runtime, 0.13 derlemelerine OTA gitmez', () => {
    const app = JSON.parse(readFileSync('app.json', 'utf8')).expo;
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(app.version).toBe('0.14.0');
    expect(app.runtimeVersion).toEqual({ policy: 'appVersion' });
    expect(pkg.dependencies['react-native-pager-view']).toBe('8.0.2');
  });
});
