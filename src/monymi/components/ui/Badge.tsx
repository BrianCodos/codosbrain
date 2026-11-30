import React from 'react';
import { Badge as SharedBadge, type Tone } from '../../../ui.tsx';
interface BadgeProps {
  children: React.ReactNode; color?: 'emerald' | 'slate' | 'indigo' | 'rose' | 'amber' | 'blue';
  size?: 'sm' | 'md'; className?: string; style?: React.CSSProperties;
}
const tones: Record<NonNullable<BadgeProps['color']>, Tone> = { emerald: 'success', slate: 'neutral', indigo: 'accent', rose: 'danger', amber: 'warning', blue: 'info' };
export const Badge: React.FC<BadgeProps> = ({ color = 'slate', size: _size, ...props }) => <SharedBadge {...props} tone={tones[color]} />;
