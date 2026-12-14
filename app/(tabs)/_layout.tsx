import {
  Building2,
  Dumbbell,
  House,
  ListChecks,
  TrendingUp,
  UserRound,
} from 'lucide-react-native';
import { FloatingTabBar } from '@/components/FloatingTabBar';
import { PagerTabs } from '@/components/PagerTabs';
import { useGymMembership } from '@/hooks/useGymMembership';
import { useFloatingTabBarLayout } from '@/hooks/useSafeBottom';
import { useColors, useGymTones } from '@/hooks/useTheme';
import { TAB_TITLES, visibleTabs } from '@/lib/tabRoutes';
import { FONT_FAMILIES } from '@/lib/typography';

const ICON = { size: 22, strokeWidth: 1.8 } as const;

/**
 * Sekmeler (v4.0a Bölüm 5, ek): üyede Bugün · Salon · Rutinler · İlerleme ·
 * Profil; üye olmayanda Salon yerine Hareketler (`src/lib/tabRoutes.ts`).
 * Rota adları değişmedi (index, gym, workout, exercises, progress, settings);
 * derin bağlantılar ve `router.push`'lar aynı. Menü havada (`FloatingTabBar`);
 * ekran içeriği menünün üstünde biter.
 *
 * v4.1 Bölüm 1: sekmeler yana kaydırılarak da değişir (`PagerTabs`,
 * react-native-pager-view). Görünmeyen sekme navigatörden `Protected` ile
 * çıkarılıyor (eskiden `href` ile gizleniyordu): sayfalar çubuktaki sekmelerle aynı.
 */
export default function TabsLayout() {
  const COLORS = useColors();
  // Salon sekmesi (v3.6c): bir salona üyeyse; salon renginde.
  const { primary } = useGymMembership();
  const gymTones = useGymTones(primary?.primaryColor);
  const { scenePadding } = useFloatingTabBarLayout();
  const tabs = visibleTabs(primary != null);
  return (
    <PagerTabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.muted,
        headerStyle: { backgroundColor: COLORS.bg },
        headerShadowVisible: false,
        headerTintColor: COLORS.text,
        headerTitleStyle: { fontFamily: FONT_FAMILIES.semibold },
        sceneStyle: { backgroundColor: COLORS.bg, paddingBottom: scenePadding },
      }}
    >
      <PagerTabs.Screen
        name="index"
        options={{
          title: TAB_TITLES.index,
          // v4.0a: başlık ekranın içinde ("BUGÜN", tarih, seri)
          headerShown: false,
          tabBarIcon: ({ color }) => <House color={color} {...ICON} />,
        }}
      />
      <PagerTabs.Protected guard={tabs.includes('gym')}>
        <PagerTabs.Screen
          name="gym"
          options={{
            title: TAB_TITLES.gym,
            tabBarActiveTintColor: gymTones.ink,
            tabBarIcon: ({ color }) => <Building2 color={color} {...ICON} />,
          }}
        />
      </PagerTabs.Protected>
      <PagerTabs.Screen
        name="workout"
        options={{
          title: TAB_TITLES.workout,
          // v4.0b: başlık ekranın içinde ("RUTİNLER" + yeni rutin)
          headerShown: false,
          tabBarIcon: ({ color }) => <Dumbbell color={color} {...ICON} />,
        }}
      />
      <PagerTabs.Protected guard={tabs.includes('exercises')}>
        <PagerTabs.Screen
          name="exercises"
          options={{
            title: TAB_TITLES.exercises,
            headerShown: false,
            tabBarIcon: ({ color }) => <ListChecks color={color} {...ICON} />,
          }}
        />
      </PagerTabs.Protected>
      <PagerTabs.Screen
        name="progress"
        options={{
          title: TAB_TITLES.progress,
          // v4.0a: başlık ekranın içinde ("İLERLEME" + Hafta / Ay / Yıl)
          headerShown: false,
          tabBarIcon: ({ color }) => <TrendingUp color={color} {...ICON} />,
        }}
      />
      <PagerTabs.Screen
        name="settings"
        options={{
          title: TAB_TITLES.settings,
          // v4.0a: avatar, ad ve eşitleme durumu ekranın içinde
          headerShown: false,
          tabBarIcon: ({ color }) => <UserRound color={color} {...ICON} />,
        }}
      />
    </PagerTabs>
  );
}
