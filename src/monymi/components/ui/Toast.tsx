import {ActionControl} from '../../../form-controls.tsx';
import React from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { AppNotification, NotificationType } from '../../types.ts';

interface ToastProps {
    notification: AppNotification;
    onDismiss: (id: string) => void;
}

const iconByType: Record<NotificationType, React.ReactNode> = {
    success: <CheckCircle className="text-emerald-500" size={20} />,
    error: <XCircle className="text-rose-500" size={20} />,
    warning: <AlertTriangle className="text-amber-500" size={20} />,
    info: <Info className="text-blue-500" size={20} />,
};

const borderByType: Record<NotificationType, string> = {
    success: 'border-l-emerald-500',
    error: 'border-l-rose-500',
    warning: 'border-l-amber-500',
    info: 'border-l-blue-500',
};

export const Toast: React.FC<ToastProps> = ({ notification, onDismiss }) => {
    return (
        <div
            role="alert"
            className={`animate-toast-in w-full sm:w-96 rounded-2xl border-l-4 ${borderByType[notification.type]} bg-white dark:bg-slate-800 shadow-2xl border border-slate-100 dark:border-slate-700 p-4 flex items-start gap-3`}
        >
            <div className="shrink-0 mt-0.5">{iconByType[notification.type]}</div>
            <div className="flex-1 min-w-0">
                {notification.title && (
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{notification.title}</p>
                )}
                <p className="text-sm text-slate-600 dark:text-slate-300 break-words">{notification.message}</p>
            </div>
            <ActionControl
                onClick={() => onDismiss(notification.id)}
                className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                aria-label="Cerrar notificación"
            >
                <X size={16} />
            </ActionControl>
        </div>
    );
};
