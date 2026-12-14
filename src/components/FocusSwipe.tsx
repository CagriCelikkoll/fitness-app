import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Keyboard, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, type NativeGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/lib/hapticsNative';
import { FOCUS_SWIPE, dragOffset, swipeDirection } from '@/lib/focusSwipe';

const OUT = { duration: 180, easing: Easing.out(Easing.quad) };
const IN = { duration: 260, easing: Easing.out(Easing.cubic) };
const BACK = { damping: 24, stiffness: 260, mass: 0.8 };

/** Kendi yatay kaydırması olan alanlar (set şeridi): orada geçiş jesti çalışmaz */
const ExclusionContext = createContext<NativeGesture | null>(null);

/**
 * Odak ekranında yana kaydırarak hareket değiştirme (v4.1 Bölüm 2).
 * Karar `src/lib/focusSwipe.ts`'te (saf). İçerik parmağı izler; bırakınca
 * ya geçer (eski içerik dışarı kayar, yenisi diğer yandan gelir) ya da geri
 * yaylanır. İlk / son harekette lastik. Geçişte hafif titreşim (kullanıcının
 * titreşim ayarına uyar).
 *
 * Yalnızca yatay ve en az `activeOffsetX` kayınca başlar, önce dikey
 * kayarsa iptal: dokunuşlar, sayı girişleri ve dikey kaydırma etkilenmez.
 * `FocusSwipeExclusion` içindeki alan (set şeridi) kendi kaydırmasını
 * yapar, geçiş jesti orada başlamaz.
 */
export function FocusSwipe({
  index,
  count,
  vibrate,
  onChange,
  children,
}: {
  index: number;
  count: number;
  vibrate: boolean;
  onChange: (index: number) => void;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const tx = useSharedValue(0);
  const w = useSharedValue(width);
  const canPrev = useSharedValue(index > 0);
  const canNext = useSharedValue(index < count - 1);

  useEffect(() => {
    w.value = width;
    canPrev.value = index > 0;
    canNext.value = index < count - 1;
  }, [width, index, count, w, canPrev, canNext]);

  // Geçiş kararından sonra JS tarafı; en son değerlerle
  const latest = useRef({ index, vibrate, onChange });
  useEffect(() => {
    latest.current = { index, vibrate, onChange };
  });
  const pendingDir = useRef<-1 | 0 | 1>(0);

  const commit = useCallback((dir: -1 | 1) => {
    const { index: from, vibrate: on, onChange: go } = latest.current;
    pendingDir.current = dir;
    Keyboard.dismiss();
    haptic('exerciseSwipe', on);
    go(from + dir);
  }, []);

  // Yeni hareket çizildi: kaydırmayla geldiyse diğer yandan kayarak girsin
  useLayoutEffect(() => {
    const dir = pendingDir.current;
    pendingDir.current = 0;
    if (dir !== 0) {
      tx.value = dir * width;
      tx.value = withTiming(0, IN);
    } else {
      tx.value = 0;
    }
    // yalnızca hareket değişince
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const exclusion = useMemo(() => Gesture.Native(), []);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-FOCUS_SWIPE.activeOffsetX, FOCUS_SWIPE.activeOffsetX])
        .failOffsetY([-FOCUS_SWIPE.failOffsetY, FOCUS_SWIPE.failOffsetY])
        .requireExternalGestureToFail(exclusion)
        .onUpdate((e) => {
          tx.value = dragOffset(e.translationX, canPrev.value, canNext.value, w.value);
        })
        .onEnd((e, success) => {
          const dir = success
            ? swipeDirection(e.translationX, e.velocityX, w.value, canPrev.value, canNext.value)
            : 0;
          if (dir === 0) {
            tx.value = withSpring(0, BACK);
            return;
          }
          tx.value = withTiming(-dir * w.value, OUT, (finished) => {
            if (finished) scheduleOnRN(commit, dir);
          });
        }),
    [exclusion, tx, w, canPrev, canNext, commit]
  );

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));

  return (
    <ExclusionContext.Provider value={exclusion}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>
      </GestureDetector>
    </ExclusionContext.Provider>
  );
}

/** İçindeki yatay kaydırılan alanda hareket geçişi başlamaz (set şeridi) */
export function FocusSwipeExclusion({ children }: { children: ReactElement }) {
  const gesture = useContext(ExclusionContext);
  if (!gesture) return children;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}
