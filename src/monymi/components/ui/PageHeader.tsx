import React from 'react';
import { PageToolbar } from '../../../page-toolbar.tsx';
interface PageHeaderProps { title: string; subtitle?: string; context?: React.ReactNode; action?: React.ReactNode; }
export const PageHeader: React.FC<PageHeaderProps> = ({ title, context, action }) => <PageToolbar label={title} context={context}>{action}</PageToolbar>;
