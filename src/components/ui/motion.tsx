import { useCallback } from 'react';
import { Pressable } from 'react-native';
import { cssInterop } from 'nativewind';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/**
 * Hafif hareketler (v4.1 Bölüm 3): kısa giriş animasyonları ve basınca
 * küçülme. Abartısız: 180–220 ms, 8 px, %3 küçülme. Sistemde "hareketi
 * azalt" açıksa Reanimated bunları kendiliğinden atlıyor.
 *
 * NativeWind sınıfları Reanimated bileşenlerinde de çalışsın diye
 * `cssInterop` burada bir kez kaydediliyor. `active:` sınıfı yine doğrudan
 * basılabilir bileşende (ders 4).
 */
export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
cssInterop(AnimatedPressable, { className: 'style' });
cssInterop(Animated.View, { className: 'style' });

export const MOTION = {
  /** Kart girişi: soluktan, 8 px aşağıdan */
  cardMs: 220,
  cardRise: 8,
  /** Liste satırı girişi: yalnızca solukluk */
  rowMs: 180,
  /** Basınca ölçek: düğme / ikon düğmesi, büyük kart */
  buttonScale: 0.97,
  cardScale: 0.985,
  pressInMs: 90,
  pressOutMs: 160,
} as const;

export const ENTER_CARD = FadeInDown.duration(MOTION.cardMs).withInitialValues({
  opacity: 0,
  transform: [{ translateY: MOTION.cardRise }],
});
export const ENTER_ROW = FadeIn.duration(MOTION.rowMs);

const PRESS_IN = { duration: MOTION.pressInMs, easing: Easing.out(Easing.quad) };
const PRESS_OUT = { duration: MOTION.pressOutMs, easing: Easing.out(Easing.quad) };

/** Basınca hafif küçülme; `onPressIn` / `onPressOut` bileşenin kendi işleyicileriyle birleştirilir */
export function usePressScale(to: number = MOTION.buttonScale) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const pressIn = useCallback(() => {
    scale.value = withTiming(to, PRESS_IN);
  }, [scale, to]);
  const pressOut = useCallback(() => {
    scale.value = withTiming(1, PRESS_OUT);
  }, [scale]);
  return { style, pressIn, pressOut };
}
