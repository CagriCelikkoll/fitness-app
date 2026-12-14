import type { ReactNode } from 'react';
import { type PressableProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { AnimatedPressable, ENTER_CARD, MOTION, usePressScale } from '@/components/ui/motion';

export type CardVariant = 'default' | 'accent' | 'outline';

const VARIANT_CLASS: Record<CardVariant, string> = {
  default: 'bg-bg-surface border border-border',
  accent: 'bg-accent',
  outline: 'bg-bg-surface border-2 border-accent',
};

export interface CardProps extends Omit<PressableProps, 'children'> {
  variant?: CardVariant;
  /** İç boşluğu kaldırır (ör. içinde tam genişlik satırlar varsa) */
  flush?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Temel kart yüzeyi. `onPress` verilirse (ya da `<Link asChild>` içine
 * konursa) basılabilir olur; aksi halde düz View.
 * v4.1: ilk çizimde kısa giriş (`ENTER_CARD`), basılabilirse hafif küçülme.
 */
export function Card({
  variant = 'default',
  flush = false,
  className = '',
  children,
  onPress,
  ...rest
}: CardProps) {
  const cls = `rounded-3xl ${flush ? '' : 'p-5'} ${VARIANT_CLASS[variant]} ${className}`;

  if (onPress) {
    return (
      <PressableCard cls={cls} onPress={onPress} {...rest}>
        {children}
      </PressableCard>
    );
  }

  return (
    <Animated.View entering={ENTER_CARD} className={cls}>
      {children}
    </Animated.View>
  );
}

function PressableCard({
  cls,
  children,
  onPressIn,
  onPressOut,
  style,
  ...rest
}: Omit<PressableProps, 'children'> & { cls: string; children?: ReactNode }) {
  const press = usePressScale(MOTION.cardScale);
  return (
    <AnimatedPressable
      entering={ENTER_CARD}
      className={`${cls} active:opacity-80`}
      {...rest}
      style={[typeof style === 'function' ? undefined : style, press.style]}
      onPressIn={(e) => {
        press.pressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.pressOut();
        onPressOut?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}
