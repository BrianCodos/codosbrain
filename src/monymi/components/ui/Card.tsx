import React from 'react';
import { Surface } from '../../../ui.tsx';
interface CardProps { children: React.ReactNode; className?: string; padding?: string; onClick?: () => void; }
export const Card: React.FC<CardProps> = ({ className = '', padding = '', ...props }) => <Surface as="div" {...props} className={`${padding} ${className}`} />;
