import type { ReactNode } from 'react';
import { View, type PressableProps } from 'react-native';
import Animated from 'react-native-reanimated';
import { ChevronRight } from 'lucide-react-native';
import { AnimatedPressable, ENTER_ROW } from '@/components/ui/motion';
import { useColors } from '@/hooks/useTheme';


interface ListRowProps extends Omit<PressableProps, 'children'> {
  children: ReactNode;
  /** Sağ taraftaki içerik (değer, rozet …) */
  right?: ReactNode;
  /** Sağda soluk ok göster */
  chevron?: boolean;
  /** Üstte ince ayraç çiz (listede ilk satır hariç) */
  divider?: boolean;
  className?: string;
}

/**
 * Sol içerik + sağ içerik satırı. `onPress` verilirse (ya da
 * `<Link asChild>` içine konursa) basılabilir.
 * v4.1: ilk çizimde kısa solukluk girişi (`ENTER_ROW`).
 */
export function ListRow({
  children,
  right,
  chevron = false,
  divider = false,
  className = '',
  onPress,
  ...rest
}: ListRowProps) {
  const COLORS = useColors();
  const cls = `min-h-[52px] flex-row items-center py-3 ${
    divider ? 'border-t border-border' : ''
  } ${className}`;

  const content = (
    <>
      <View className="flex-1">{children}</View>
      {right != null && <View className="ml-3">{right}</View>}
      {chevron && (
        <View className="ml-2">
          <ChevronRight color={COLORS.muted} size={18} />
        </View>
      )}
    </>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        entering={ENTER_ROW}
        onPress={onPress}
        className={`${cls} active:opacity-70`}
        {...rest}
      >
        {content}
      </AnimatedPressable>
    );
  }

  return (
    <Animated.View entering={ENTER_ROW} className={cls}>
      {content}
    </Animated.View>
  );
}
