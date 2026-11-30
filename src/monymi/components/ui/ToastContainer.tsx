import React from 'react';
import { createPortal } from 'react-dom';
import { Toast } from './Toast.tsx';
import { AppNotification } from '../../types.ts';

interface ToastContainerProps {
    notifications: AppNotification[];
    onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ notifications, onDismiss }) => {
    if (notifications.length === 0) return null;

    return createPortal(
        <div className="fixed top-4 inset-x-4 sm:inset-x-auto sm:right-4 z-[200] flex flex-col gap-2 items-center sm:items-end pointer-events-none">
            {notifications.map(notification => (
                <div key={notification.id} className="pointer-events-auto w-full sm:w-auto">
                    <Toast notification={notification} onDismiss={onDismiss} />
                </div>
            ))}
        </div>,
        document.querySelector('.monymi-app') || document.body
    );
};
