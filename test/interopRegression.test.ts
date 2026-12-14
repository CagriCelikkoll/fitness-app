import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * v4.1 Bölüm 3 geri dönüşü. `cssInterop(Animated.View | AnimatedPressable)`
 * kaydı, o bileşenin uygulamadaki BÜTÜN kullanımlarını (className olmasa da)
 * NativeWind'in içinden geçiriyordu: `style` prop'u kurala çevrilip
 * düzleştiriliyor, Reanimated'ın canlı stil nesnesi bozuluyordu. Sonuç:
 * odak ekranının içeriği boş, düğmeler yanlış renkte, özetin kapatma
 * düğmesi çalışmıyordu (iPhone, 0.13 preview). Bu testler aynı yola geri
 * dönülmesini engeller.
 */

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

const read = (f: string) => readFileSync(f, 'utf8');

describe('NativeWind kaydı', () => {
  it('uygulamada cssInterop / remapProps kaydı yok', () => {
    const offenders = [...sourceFiles('app'), ...sourceFiles('src')].filter((f) =>
      /\b(cssInterop|remapProps)\s*\(/.test(read(f))
    );
    expect(offenders).toEqual([]);
  });

  it('Reanimated bileşenine className verilmiyor (kayıt olmadan sınıf işlenmez)', () => {
    const offenders = [...sourceFiles('app'), ...sourceFiles('src')].filter((f) =>
      /<Animated(Pressable|\.\w+)\b[^>]*\bclassName=/s.test(read(f))
    );
    expect(offenders).toEqual([]);
  });
});

describe('ortak düğmeler ve kartlar düz React Native bileşeni', () => {
  for (const f of ['Buttons.tsx', 'IconButton.tsx', 'Card.tsx', 'ListRow.tsx']) {
    it(f, () => {
      const src = read(`src/components/ui/${f}`);
      expect(src).toMatch(/import \{[^}]*\bPressable\b[^}]*\} from 'react-native'/);
      expect(src).not.toContain('react-native-reanimated');
      expect(src).not.toContain('AnimatedPressable');
      // onPress dahil bütün prop'lar Pressable'a geçiyor
      expect(src).toContain('{...rest}');
    });
  }
});

describe('odak görünümü sarmalayıcısı', () => {
  const swipe = read('src/components/FocusSwipe.tsx');
  const active = read('app/session/active.tsx');

  it('kaydırma kabı tam yükseklik (flex: 1), className yok, içeriği çiziyor', () => {
    expect(swipe).toContain('<Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>');
    expect(swipe).not.toMatch(/<Animated\.View[^>]*className=/);
  });

  it('içerik ilk çizimde yerinde (kayma yalnızca geçişte)', () => {
    expect(swipe).toContain('const tx = useSharedValue(0);');
    expect(swipe).toMatch(/\} else \{\s*tx\.value = 0;\s*\}/);
  });

  it('FocusView, FocusSwipe içinde çiziliyor', () => {
    const block = active.split('<FocusSwipe')[1]?.split('</FocusSwipe>')[0] ?? '';
    expect(block).toContain('<FocusView');
    expect(block).toContain('row={current}');
  });
});

describe('özet ekranı kapatma', () => {
  const summary = read('app/session/summary.tsx');

  it('"Kaydet ve kapat" onPress ile close\'u çağırıyor, close sekmeye dönüyor', () => {
    expect(summary).toMatch(/<PrimaryButton label="Kaydet ve kapat"[^>]*onPress=\{close\}/);
    const close = summary.split('const close = () => {')[1]?.split('\n  };')[0] ?? '';
    expect(close).toContain("router.replace('/(tabs)/workout')");
  });

  it('geri kaydırması kapalı: çıkış yalnızca bu düğmeyle', () => {
    const layout = read('app/_layout.tsx');
    const block = layout.split('name="session/summary"')[1]?.split('<Stack.Screen')[0] ?? '';
    expect(block).toContain('gestureEnabled: false');
  });
});
