import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { InteractionManager, View, type StyleProp, type ViewStyle } from 'react-native';
import PagerView from 'react-native-pager-view';
import Animated, { useEvent, useHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { withLayoutContext } from 'expo-router';
// expo-router kendi react-navigation kopyasını kullanıyor; navigatör aynı
// kopyayla kurulmalı (ayrı @react-navigation paketi bağlamı görmez)
import {
  TabActions,
  TabRouter,
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type Descriptor,
  type NavigationHelpers,
  type NavigationProp,
  type ParamListBase,
  type TabActionHelpers,
  type TabNavigationState,
  type TabRouterOptions,
} from 'expo-router/build/react-navigation/native';
import { Header, Screen, getHeaderTitle, type HeaderOptions } from 'expo-router/build/react-navigation/elements';

/**
 * Kaydırılabilir alt sekmeler (v4.1 Bölüm 1). expo-router'ın `Tabs`'ı
 * yalnızca seçili sekmeyi çiziyor, yana kaydırma yok. Bu navigatör aynı
 * sekme yönlendiricisini (`TabRouter`) kullanıyor; sayfalar
 * `react-native-pager-view`'da yan yana. Rotalar, derin bağlantılar,
 * `router.push('/(tabs)/…')` ve `tabPress` olayları aynı.
 *
 * - Görünmeyen sekme (üyelik, `tabRoutes.ts`) navigatörde hiç yok:
 *   `PagerTabs.Protected` ile çıkarılıyor. Sayfalar = çubuktaki sekmeler.
 * - Sayfa yalnızca açılınca çizilir; komşu sekmeler ilk etkileşimden sonra
 *   hazırlanır ki kaydırınca boş sayfa görünmesin.
 * - Konum (`position`, sayfa cinsinden) UI iş parçacığında güncellenir;
 *   alt çubuktaki hap onu çizer. Hap sürüklenirken (`pillDriving`) sayfa
 *   kaydırmasının konumu yok sayılır.
 * - Sekme içindeki yatay kaydırılan alanlar önce kendileri kayar: iOS'ta
 *   iç içe UIScrollView, Android'de pager-view'ın `NestedScrollableHost`'u.
 */

export type PagerTabOptions = HeaderOptions & {
  title?: string;
  headerShown?: boolean;
  tabBarIcon?: (props: { focused: boolean; color: string; size: number }) => ReactNode;
  tabBarActiveTintColor?: string;
  tabBarInactiveTintColor?: string;
  sceneStyle?: StyleProp<ViewStyle>;
};

export type PagerTabEventMap = {
  tabPress: { data: undefined; canPreventDefault: true };
  tabLongPress: { data: undefined };
};

export interface PagerTabBarProps {
  state: TabNavigationState<ParamListBase>;
  descriptors: Record<string, Descriptor<PagerTabOptions, NavigationProp<ParamListBase>, any>>;
  navigation: NavigationHelpers<ParamListBase, PagerTabEventMap>;
  /** Sayfa cinsinden anlık konum */
  position: SharedValue<number>;
  /** Hap sürükleniyor / yerine oturuyor: sayfa kaydırması konumu yazmaz */
  pillDriving: SharedValue<boolean>;
}

type PagerTabNavigatorProps = DefaultNavigatorOptions<
  ParamListBase,
  string | undefined,
  TabNavigationState<ParamListBase>,
  PagerTabOptions,
  PagerTabEventMap,
  NavigationProp<ParamListBase>
> &
  TabRouterOptions & {
    tabBar: (props: PagerTabBarProps) => ReactNode;
  };

const AnimatedPagerView = Animated.createAnimatedComponent(PagerView);

type PageScrollEvent = { position: number; offset: number; eventName: string };

/** pager-view'ın Reanimated örneği: kaydırma olayı UI iş parçacığında */
function usePageScrollHandler(onPageScroll: (e: PageScrollEvent) => void) {
  const { doDependenciesDiffer } = useHandler({ onPageScroll }, []);
  const handler = useEvent<PageScrollEvent>(
    (event) => {
      'worklet';
      if (event.eventName.endsWith('onPageScroll')) onPageScroll(event);
    },
    ['onPageScroll'],
    doDependenciesDiffer
  );
  // Reanimated işleyicisi native olaya bağlanıyor; tip pager-view'ınkiyle örtüşmüyor
  return handler as unknown as ComponentProps<typeof PagerView>['onPageScroll'];
}

function PagerTabNavigator({
  id,
  initialRouteName,
  backBehavior,
  children,
  layout,
  screenListeners,
  screenOptions,
  screenLayout,
  UNSTABLE_router,
  tabBar,
}: PagerTabNavigatorProps) {
  const { state, descriptors, navigation, NavigationContent } = useNavigationBuilder<
    TabNavigationState<ParamListBase>,
    TabRouterOptions,
    TabActionHelpers<ParamListBase>,
    PagerTabOptions,
    PagerTabEventMap
  >(TabRouter, {
    id,
    initialRouteName,
    backBehavior,
    children,
    layout,
    screenListeners,
    screenOptions,
    screenLayout,
    UNSTABLE_router,
  });

  const pager = useRef<PagerView>(null);
  const position = useSharedValue(state.index);
  const pillDriving = useSharedValue(false);
  // Pager'ın bulunduğu / gittiği sayfa (JS tarafı)
  const shownIndex = useRef(state.index);

  // Sekme seçimi (dokunma, hap, router.push) → sayfa kayarak gelir
  useEffect(() => {
    if (state.index === shownIndex.current) return;
    shownIndex.current = state.index;
    pager.current?.setPage(state.index);
  }, [state.index]);

  // Sekme listesi değişti (üyelik): sayfa sayısı değişti, yeri düzelt
  const routesKey = state.routes.map((r) => r.key).join('|');
  const firstRoutes = useRef(routesKey);
  useEffect(() => {
    if (firstRoutes.current === routesKey) return;
    firstRoutes.current = routesKey;
    shownIndex.current = state.index;
    position.value = state.index;
    pager.current?.setPageWithoutAnimation(state.index);
    // yalnızca liste değişince
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routesKey]);

  // Tembel çizim: açılan sekme hemen, komşuları etkileşimden sonra
  const focusedKey = state.routes[state.index]?.key;
  const [loaded, setLoaded] = useState<string[]>(() => (focusedKey ? [focusedKey] : []));
  if (focusedKey && !loaded.includes(focusedKey)) setLoaded([...loaded, focusedKey]);
  useEffect(() => {
    const neighbors = [state.routes[state.index - 1]?.key, state.routes[state.index + 1]?.key].filter(
      (k): k is string => k != null
    );
    const task = InteractionManager.runAfterInteractions(() => {
      setLoaded((prev) => (neighbors.every((k) => prev.includes(k)) ? prev : [...new Set([...prev, ...neighbors])]));
    });
    return () => task.cancel();
  }, [state.index, state.routes]);

  const onPageScroll = usePageScrollHandler((e) => {
    'worklet';
    if (!pillDriving.value) position.value = e.position + e.offset;
  });

  const onPageSelected = useCallback(
    (e: { nativeEvent: { position: number } }) => {
      const index = e.nativeEvent.position;
      shownIndex.current = index;
      const route = state.routes[index];
      if (!route || index === state.index) return;
      navigation.dispatch({ ...TabActions.jumpTo(route.name, route.params), target: state.key });
    },
    [navigation, state.index, state.key, state.routes]
  );

  const onPageScrollStateChanged = useCallback(
    (e: { nativeEvent: { pageScrollState: string } }) => {
      if (e.nativeEvent.pageScrollState === 'idle') pillDriving.value = false;
    },
    [pillDriving]
  );

  return (
    <NavigationContent>
      <View style={{ flex: 1 }}>
        <AnimatedPagerView
          ref={pager}
          style={{ flex: 1 }}
          initialPage={state.index}
          offscreenPageLimit={state.routes.length}
          keyboardDismissMode="on-drag"
          onPageScroll={onPageScroll}
          onPageSelected={onPageSelected}
          onPageScrollStateChanged={onPageScrollStateChanged}
        >
          {state.routes.map((route, i) => {
            const descriptor = descriptors[route.key]!;
            const { options } = descriptor;
            return (
              <View key={route.key} style={{ flex: 1 }} collapsable={false}>
                {loaded.includes(route.key) ? (
                  <Screen
                    focused={i === state.index}
                    route={descriptor.route}
                    navigation={descriptor.navigation}
                    headerShown={options.headerShown}
                    header={<Header {...options} title={getHeaderTitle(options, route.name)} />}
                    style={options.sceneStyle}
                  >
                    {descriptor.render()}
                  </Screen>
                ) : null}
              </View>
            );
          })}
        </AnimatedPagerView>
        {tabBar({ state, descriptors, navigation, position, pillDriving })}
      </View>
    </NavigationContent>
  );
}

const createPagerTabNavigator = createNavigatorFactory(PagerTabNavigator);

export const PagerTabs = withLayoutContext<
  PagerTabOptions,
  typeof PagerTabNavigator,
  TabNavigationState<ParamListBase>,
  PagerTabEventMap
>(createPagerTabNavigator().Navigator as unknown as typeof PagerTabNavigator);
