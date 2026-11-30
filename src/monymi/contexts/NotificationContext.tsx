import React, { createContext, useCallback, useContext, useRef, useState, useEffect } from 'react';
import { ToastContainer } from '../components/ui/ToastContainer.tsx';
import { AppNotification, NotificationType } from '../types.ts';

interface NotifyOptions {
    title?: string;
    duration?: number;
}

interface NotificationContextType {
    notify: (type: NotificationType, message: string, options?: NotifyOptions) => void;
    success: (message: string, options?: NotifyOptions) => void;
    error: (message: string, options?: NotifyOptions) => void;
    warning: (message: string, options?: NotifyOptions) => void;
    info: (message: string, options?: NotifyOptions) => void;
    dismiss: (id: string) => void;
}

const DEFAULT_DURATIONS: Record<NotificationType, number> = {
    success: 4000,
    info: 4000,
    warning: 5000,
    error: 6000,
};

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotify = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotify must be used within a NotificationProvider');
    }
    return context;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    useEffect(() => () => { for (const timer of timers.current.values()) clearTimeout(timer); timers.current.clear(); }, []);

    const dismiss = useCallback((id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
        const timer = timers.current.get(id);
        if (timer) {
            clearTimeout(timer);
            timers.current.delete(id);
        }
    }, []);

    const notify = useCallback((type: NotificationType, message: string, options?: NotifyOptions) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const duration = options?.duration ?? DEFAULT_DURATIONS[type];
        const notification: AppNotification = { id, type, message, title: options?.title, duration };

        setNotifications(prev => [...prev, notification]);

        if (duration > 0) {
            const timer = setTimeout(() => dismiss(id), duration);
            timers.current.set(id, timer);
        }
    }, [dismiss]);

    const success = useCallback((message: string, options?: NotifyOptions) => notify('success', message, options), [notify]);
    const error = useCallback((message: string, options?: NotifyOptions) => notify('error', message, options), [notify]);
    const warning = useCallback((message: string, options?: NotifyOptions) => notify('warning', message, options), [notify]);
    const info = useCallback((message: string, options?: NotifyOptions) => notify('info', message, options), [notify]);

    return (
        <NotificationContext.Provider value={{ notify, success, error, warning, info, dismiss }}>
            {children}
            <ToastContainer notifications={notifications} onDismiss={dismiss} />
        </NotificationContext.Provider>
    );
};
