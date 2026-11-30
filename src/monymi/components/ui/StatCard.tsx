import React from 'react';
import { MetricCard } from '../../../ui.tsx';


interface StatCardProps {
    label: string;
    value: React.ReactNode;
    icon: React.ReactNode;
    color?: 'emerald' | 'blue' | 'rose' | 'violet' | 'amber' | 'indigo' | 'slate';
    /** Texto corto bajo el valor, o contenido más rico (ej. una barra de progreso) cuando el dato lo amerita. */
    subtitle?: React.ReactNode;
    className?: string;
}

/** Compatibility adapter: every metric uses the same semantic component. */
export const StatCard: React.FC<StatCardProps> = ({ label, value, icon, color = 'slate', subtitle, className = '' }) => <MetricCard label={label} value={value} icon={icon} hint={subtitle} className={className} tone={color === 'emerald' ? 'accent' : color === 'rose' ? 'danger' : color === 'amber' ? 'warning' : 'neutral'} />;
