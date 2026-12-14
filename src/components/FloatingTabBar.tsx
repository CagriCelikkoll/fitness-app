import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { PagerTabBarProps } from '@/components/PagerTabs';
import { Text } from '@/components/ui/Text';
import { FALLBACK_REST_VIBRATE, useAppSettings } from '@/hooks/useAppSettings';
import { useFloatingTabBarLayout } from '@/hooks/useSafeBottom';
import { useColors } from '@/hooks/useTheme';
import { withAlpha } from '@/lib/color';
import { haptic } from '@/lib/hapticsNative';
import { TAB_BAR } from '@/lib/safeArea';
import { TAB_PILL, dragPosition, nearestTab, pillLeft, pillWidth } from '@/lib/tabPager';
import { FONT_FAMILIES } from '@/lib/typography';

const BORDER = 1;
const SETTLE = { damping: 22, stiffness: 260, mass: 0.7 };
/** Pager kayması bitince hap serbest kalıyor (idle); olay gelmezse yedek süre */
const PILL_RELEASE_FALLBACK_MS = 700;

/**
 * Havada duran alt menü (v4.0a Bölüm 5): kenarlardan 16, alttan gezinme
 * çubuğu + 22, yükseklik 64, radius 22, zemin `surface` %94, 1 px `line`.
 * Etiket 12 px; aktif sekme ikon + yazı `brand` mürekkebi (sekmenin kendi
 * `tabBarActiveTintColor`'ı varsa o: Salon sekmesi salon renginde).
 * Klavye açıkken menü gizli.
 *
 * v4.1 Bölüm 1: aktif sekmenin arkasında hap. Sayfalar kaydırılırken
 * parmağı izler (`position`, `PagerTabs`). Hap çubukta yana sürüklenerek de
 * taşınır; bırakınca en yakın sekmeye yaylanarak oturur, hafif tık verir ve
 * o sekmeye geçer. Dokunarak seçim aynı (sayfa kayarak gelir).
 * Reanimated bileşenlerine yalnızca `style` (className yok).
 */
export function FloatingTabBar({ state, descriptors, navigation, position, pillDriving }: PagerTabBarProps) {
  const COLORS = useColors();
  const { bottom, keyboardVisible } = useFloatingTabBarLayout();
  const { settings } = useAppSettings();
  const vibrate = settings?.restTimerVibrate ?? FALLBACK_REST_VIBRATE;

  const count = state.routes.length;
  const countSV = useSharedValue(count);
  const barWidth = useSharedValue(0);
  const dragStart = useSharedValue(0);
  useEffect(() => {
    countSV.value = count;
  }, [count, countSV]);

  // Hap bırakılınca JS tarafı; en son değerlerle
  const latest = useRef({ state, navigation, vibrate });
  useEffect(() => {
    latest.current = { state, navigation, vibrate };
  });
  const release = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (release.current) clearTimeout(release.current);
  }, []);

  const settle = useCallback(
    (target: number) => {
      const { state: s, navigation: nav, vibrate: on } = latest.current;
      haptic('tabSwitch', on);
      const route = s.routes[target];
      if (!route || target === s.index) {
        pillDriving.value = false;
        return;
      }
      nav.navigate(route.name, route.params);
      if (release.current) clearTimeout(release.current);
      release.current = setTimeout(() => {
        pillDriving.value = false;
      }, PILL_RELEASE_FALLBACK_MS);
    },
    [pillDriving]
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-TAB_PILL.dragActiveOffsetX, TAB_PILL.dragActiveOffsetX])
        .failOffsetY([-TAB_PILL.dragFailOffsetY, TAB_PILL.dragFailOffsetY])
        .onStart(() => {
          pillDriving.value = true;
          dragStart.value = position.value;
        })
        .onUpdate((e) => {
          position.value = dragPosition(dragStart.value, e.translationX, barWidth.value, countSV.value);
        })
        .onEnd(() => {
          const target = nearestTab(position.value, countSV.value);
          position.value = withSpring(target, SETTLE);
          scheduleOnRN(settle, target);
        }),
    [barWidth, countSV, dragStart, pillDriving, position, settle]
  );

  const pillStyle = useAnimatedStyle(() => ({
    width: pillWidth(barWidth.value, countSV.value),
    opacity: barWidth.value > 0 ? 1 : 0,
    transform: [{ translateX: pillLeft(position.value, barWidth.value, countSV.value) }],
  }));

  if (keyboardVisible) return null;

  const focusedKey = state.routes[state.index]?.key;
  const focusedTint =
    (focusedKey ? descriptors[focusedKey]?.options.tabBarActiveTintColor : undefined) ?? COLORS.accent;

  return (
    <GestureDetector gesture={pan}>
      <View
        accessibilityRole="tablist"
        onLayout={(e) => {
          barWidth.value = e.nativeEvent.layout.width - BORDER * 2;
        }}
        style={{
          position: 'absolute',
          left: TAB_BAR.side,
          right: TAB_BAR.side,
          bottom,
          height: TAB_BAR.height,
          borderRadius: TAB_BAR.radius,
          backgroundColor: withAlpha(COLORS.surface, 0.94),
          borderWidth: BORDER,
          borderColor: COLORS.border,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: TAB_PILL.insetY,
              bottom: TAB_PILL.insetY,
              borderRadius: TAB_PILL.radius,
              backgroundColor: withAlpha(focusedTint, TAB_PILL.alpha),
            },
            pillStyle,
          ]}
        />
        {state.routes.map((route, i) => {
          const { options } = descriptors[route.key]!;
          const focused = i === state.index;
          const color = focused ? (options.tabBarActiveTintColor ?? COLORS.accent) : COLORS.muted;
          const label = String(options.title ?? route.name);
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              className="flex-1 h-full items-center justify-center active:opacity-70"
            >
              {options.tabBarIcon?.({ focused, color, size: 22 })}
              <Text
                numberOfLines={1}
                style={{
                  color,
                  fontSize: 12,
                  marginTop: 3,
                  fontFamily: focused ? FONT_FAMILIES.bold : FONT_FAMILIES.semibold,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </GestureDetector>
  );
}
