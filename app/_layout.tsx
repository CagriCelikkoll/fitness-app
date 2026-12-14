import '../global.css';

import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import migrations from '../drizzle/migrations';
import { DATABASE_NAME } from '@/db/client';
import { seedIfEmpty } from '@/db/seed';
import { useDb } from '@/hooks/useDb';
import { useSyncTriggers } from '@/hooks/useSyncTriggers';
import { useVisitWorkoutLink } from '@/hooks/useVisits';
import { useAnnouncementTriggers } from '@/hooks/useAnnouncements';
import { useClassScheduleTriggers } from '@/hooks/useClassSchedule';
import { useClassReminderResponses } from '@/lib/classReminderNative';
import { usePushRegistration, usePushResponses } from '@/lib/pushNative';
import { usePrivacyAckSync } from '@/hooks/usePrivacyNotice';
import { usePurchasesSync } from '@/hooks/usePremium';
import { installRestNotifications } from '@/lib/restNative';
import { connectRestTimerPersistence } from '@/lib/sessionRecovery';
import { useActiveWorkoutStore } from '@/stores/activeWorkoutStore';
import { AppThemeProvider, useColors } from '@/hooks/useTheme';
import { useScreenBottomInset } from '@/hooks/useSafeBottom';
import { FONT_ASSETS } from '@/lib/fontAssets';
import { FONT_FAMILIES } from '@/lib/typography';
import { STACK_ANIMATION, STACK_FULL_SCREEN_GESTURE, modalAnimation } from '@/lib/navigationMotion';

// Dinlenme bildirimi: ön plan işleyicisi + sayaç dinleyicisi. İzin
// burada istenmiyor, ilk dinlenme başlarken soruluyor.
installRestNotifications();

// Dinlenme sayacı kv-store'a yazılıyor: uygulama arka planda kapatılırsa
// yarım antrenmanla birlikte geri gelsin (bkz. useSessionRecovery).
connectRestTimerPersistence(useActiveWorkoutStore, Storage, (err) =>
  console.warn('[SESSION-RECOVERY] Sayaç kaydedilemedi:', err)
);

// SQLiteProvider'ın açtığı bağlantı için başlangıç ayarları.
// foreign_keys bağlantı düzeyinde bir pragma ve SQLite'ta varsayılan
// KAPALI; açılmadığı sürece şemadaki onDelete cascade/set null kuralları
// hiç tetiklenmiyor. onInit, children render edilmeden — yani
// DatabaseInitializer'daki migration'lardan önce — çalışır.
const initDatabase = async (db: SQLiteDatabase) => {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const fk = await db.getFirstAsync<{ foreign_keys: number }>(
    'PRAGMA foreign_keys;'
  );
  console.log('[DB-INIT] foreign_keys =', fk?.foreign_keys);
};

// Referansları modül düzeyinde sabit tutuyoruz: SQLiteProvider bunları
// kendi effect'inin bağımlılığında kullanıyor, her render'da yeni nesne
// verirsek veritabanını kapatıp yeniden açıyor.
const SQLITE_OPTIONS = { enableChangeListener: true };

/**
 * Migrations'ları çalıştırır ve seed eder.
 * SQLiteProvider'ın içinde olması gerekir (useDb → useSQLiteContext),
 * o yüzden ayrı bir component.
 */
function DatabaseInitializer({ children }: { children: React.ReactNode }) {
  const COLORS = useColors();
  const db = useDb();
  const { success, error } = useMigrations(db, migrations);
  const [seedState, setSeedState] = useState<
    'idle' | 'seeding' | 'done' | 'error'
  >('idle');
  const [seedError, setSeedError] = useState<string | null>(null);

  useEffect(() => {
    if (!success || seedState !== 'idle') return;

    setSeedState('seeding');
    seedIfEmpty(db)
      .then((result) => {
        if (result.seeded) {
          console.log(
            `[seed] ${result.exerciseCount} egzersiz yüklendi.`
          );
        }
        setSeedState('done');
      })
      .catch((err) => {
        console.error('[seed] Hata:', err);
        setSeedError(String(err));
        setSeedState('error');
      });
  }, [success, seedState, db]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="text-danger text-center">
          Migration hatası: {error.message}
        </Text>
      </View>
    );
  }

  if (!success || seedState === 'seeding') {
    return (
      <View className="flex-1 items-center justify-center bg-bg gap-4">
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text className="text-muted text-sm tracking-wide">
          {!success
            ? 'Veritabanı hazırlanıyor...'
            : 'Egzersiz kütüphanesi yükleniyor...'}
        </Text>
      </View>
    );
  }

  if (seedState === 'error') {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="text-danger text-center">
          Seed hatası: {seedError}
        </Text>
      </View>
    );
  }

  return <>{children}</>;
}

/**
 * Eşitleme (v3.1b), duyuru (v3.2b) ve ders programı (v3.2c) tetikleyicileri. Bayrak kapalıyken
 * ya da giriş yapılmamışken hiçbir şey yapmaz. Veritabanı hazır olduktan
 * sonra.
 */
function SyncTriggers() {
  useSyncTriggers();
  useAnnouncementTriggers();
  useClassScheduleTriggers();
  // Ders hatırlatmasına dokununca program ekranı (v3.2c)
  useClassReminderResponses();
  // Push (v3.3): salon üyesiyse token kaydı; bildirime dokununca ilgili ekran
  usePushRegistration();
  usePushResponses();
  // Salon girişi (v3.6c): antrenman bitince ziyarete bağla (otomatik çıkış)
  useVisitWorkoutLink();
  // Aydınlatma metni onayı (v3.7): girişte işaretleneni sunucuya yaz
  usePrivacyAckSync();
  // Premium (0.13 Bölüm 7): bayrak kapalıyken hiçbir şey yapmaz
  usePurchasesSync();
  return null;
}

export default function RootLayout() {
  // Archivo (v4.0a): yerel dosya, birkaç ms; yüklenene kadar boş. Hata
  // olursa sistem yazı tipiyle devam.
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  useEffect(() => {
    if (fontError) console.warn('[FONT] Yazı tipi yüklenemedi:', fontError);
  }, [fontError]);
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Tema (v3.5): durum çubuğu, CSS değişkenleri, useColors() */}
        <AppThemeProvider>
          <SQLiteProvider
            databaseName={DATABASE_NAME}
            options={SQLITE_OPTIONS}
            onInit={initDatabase}
          >
            <DatabaseInitializer>
              <SyncTriggers />
              <RootStack />
            </DatabaseInitializer>
          </SQLiteProvider>
        </AppThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootStack() {
  const COLORS = useColors();
  // Alt güvenli alan (v3.6e): her yığın ekranının içeriği gezinme
  // çubuğunun üstünde biter; ekranlar ayrıca alt boşluk eklemez.
  const bottomInset = useScreenBottomInset();
  return (
    <Stack
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: COLORS.bg },
        headerShadowVisible: false,
        headerTintColor: COLORS.text,
        headerTitleStyle: { fontFamily: FONT_FAMILIES.semibold },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: COLORS.bg, paddingBottom: bottomInset(route.name) },
        // v4.1: iOS kayma geçişi ve her yerden geri kaydırma (`navigationMotion.ts`)
        animation: STACK_ANIMATION,
        fullScreenGestureEnabled: STACK_FULL_SCREEN_GESTURE,
      })}
    >
      <Stack.Screen
        name="(tabs)"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="exercise/[id]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="exercise/index"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="routine/[id]"
        options={{
          title: 'Rutin',
          presentation: 'modal',
          animation: modalAnimation(Platform.OS),
        }}
      />
      <Stack.Screen
        name="routine/cover/[id]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="templates/index"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="templates/[id]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="templates/recommend"
        options={{ title: 'Program önerisi' }}
      />
      <Stack.Screen
        name="metrics/[date]"
        options={{ title: 'Ölçüm', presentation: 'modal', animation: modalAnimation(Platform.OS) }}
      />
      <Stack.Screen
        name="history"
        options={{ title: 'Antrenman Geçmişi' }}
      />
      <Stack.Screen
        name="muscles"
        options={{ title: 'Kas haritası' }}
      />
      <Stack.Screen
        name="settings/[group]"
        options={{ title: 'Ayarlar' }}
      />
      <Stack.Screen
        name="session/[id]"
        options={{ title: 'Antrenman' }}
      />
      <Stack.Screen
        name="session/active"
        options={{
          title: 'Antrenman',
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="session/summary"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="onboarding"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="legal/[doc]"
        options={{ title: 'Metin' }}
      />
      <Stack.Screen
        name="consent"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="account/sign-in"
        options={{ title: 'Hesap' }}
      />
      <Stack.Screen
        name="account/join-gym"
        options={{ title: 'Salona katıl' }}
      />
      <Stack.Screen
        name="account/name"
        options={{ title: 'Adın' }}
      />
      <Stack.Screen
        name="account/delete"
        options={{ title: 'Hesabı sil' }}
      />
      <Stack.Screen
        name="gym/members"
        options={{ title: 'Üyeler' }}
      />
      <Stack.Screen
        name="gym/member"
        options={{ title: 'Üye' }}
      />
      <Stack.Screen
        name="gym/settings"
        options={{ title: 'Salon ayarları' }}
      />
      <Stack.Screen
        name="announcements/index"
        options={{ title: 'Duyurular' }}
      />
      <Stack.Screen
        name="announcements/edit"
        options={{ title: 'Duyuru' }}
      />
      <Stack.Screen
        name="classes/index"
        options={{ title: 'Ders programı' }}
      />
      <Stack.Screen
        name="classes/templates"
        options={{ title: 'Programı düzenle' }}
      />
      <Stack.Screen
        name="classes/template"
        options={{ title: 'Ders' }}
      />
      <Stack.Screen
        name="trainer/students"
        options={{ title: 'Öğrencilerim' }}
      />
      <Stack.Screen
        name="trainer/add"
        options={{ title: 'Öğrenci ekle' }}
      />
      <Stack.Screen
        name="trainer/consent"
        options={{ title: 'Hoca isteği' }}
      />
      <Stack.Screen
        name="trainer/mine"
        options={{ title: 'Hocalarım' }}
      />
      <Stack.Screen
        name="trainer/student"
        options={{ title: 'Öğrenci' }}
      />
      <Stack.Screen
        name="programs/index"
        options={{ title: 'Programlar' }}
      />
      <Stack.Screen
        name="programs/[id]"
        options={{ title: 'Program' }}
      />
      <Stack.Screen
        name="programs/manage"
        options={{ title: 'Programlarım' }}
      />
      <Stack.Screen
        name="programs/edit"
        options={{ title: 'Program' }}
      />
      <Stack.Screen
        name="programs/assign"
        options={{ title: 'Öğrencilerine ata' }}
      />
      <Stack.Screen
        name="trainer/assign"
        options={{ title: 'Program ata' }}
      />
      <Stack.Screen
        name="checkin"
        options={{ title: 'Salona giriş' }}
      />
      <Stack.Screen
        name="gym/panel"
        options={{ title: 'Salon paneli' }}
      />
      <Stack.Screen
        name="gym/qr"
        options={{ title: 'QR afişi' }}
      />
      <Stack.Screen
        name="gym/visit"
        options={{ title: 'Elle giriş' }}
      />
      <Stack.Screen
        name="feedback/new"
        options={{ title: 'Öneri / Şikâyet' }}
      />
      <Stack.Screen
        name="feedback/mine"
        options={{ title: 'Gönderdiklerim' }}
      />
      <Stack.Screen
        name="gym/feedback/index"
        options={{ title: 'Geri bildirimler' }}
      />
      <Stack.Screen
        name="gym/feedback/[id]"
        options={{ title: 'Geri bildirim' }}
      />
    </Stack>
  );
}
