import {InputControl} from '../../../form-controls.tsx';
import React, { useState, useEffect } from 'react';
import { FormPage } from '../ui/FormPage.tsx';
import { Button } from '../ui/Button.tsx';
import { Badge } from '../ui/Badge.tsx';
import { Typography } from '../ui/Typography.tsx';
import { Reminder, SharedReminderConfig } from '../../types.ts';
import { Share2, Copy, ExternalLink, ShieldAlert, CheckCircle, Eye, Pencil } from 'lucide-react';
import { useConfirm } from '../../contexts/ConfirmContext.tsx';
import { useNotify } from '../../contexts/NotificationContext.tsx';

type Permission = SharedReminderConfig['permission'];

interface ShareReminderModalProps {
    onClose: () => void;
    reminder: Reminder;
    onShare: (reminderId: string, permission: Permission) => Promise<void>;
    onUnshare: (reminderId: string) => Promise<void>;
}

const PERMISSION_OPTIONS: { value: Permission; label: string; description: string; icon: React.ReactNode; badge: string }[] = [
    {
        value: 'view',
        label: 'Solo ver',
        description: 'Cualquiera con el enlace puede verlo, sin necesidad de cuenta.',
        icon: <Eye size={18} />,
        badge: 'Sin cuenta'
    },
    {
        value: 'edit',
        label: 'Editar',
        description: 'Puede marcar como pagado/hecho y editar el título y el monto.',
        icon: <Pencil size={18} />,
        badge: 'Requiere cuenta'
    }
];

export const ShareReminderModal: React.FC<ShareReminderModalProps> = ({
    onClose,
    reminder,
    onShare,
    onUnshare
}) => {
    const [permission, setPermission] = useState<Permission>(reminder.sharedConfig?.permission || 'view');
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const { confirm } = useConfirm();
    const { error: notifyError } = useNotify();

    useEffect(() => {
        setPermission(reminder.sharedConfig?.permission || 'view');
    }, [reminder.sharedConfig]);

    const isShared = !!reminder.sharedConfig?.isPublic && !!reminder.sharedConfig?.permission;
    const shareUrl = isShared ? `${window.location.origin}/share-event/${reminder.sharedConfig?.shareId}` : '';
    const activePermission = PERMISSION_OPTIONS.find(p => p.value === reminder.sharedConfig?.permission);

    const handleShare = async () => {
        setLoading(true);
        try {
            await onShare(reminder.id, permission);
        } catch (error) {
            console.error('Error sharing reminder:', error);
            notifyError('Error al compartir. Por favor intenta de nuevo.');
        } finally {
            setLoading(false);
        }
    };

    const handleUnshare = async () => {
        const isConfirmed = await confirm({
            title: '¿Dejar de compartir?',
            message: 'El enlace dejará de funcionar inmediatamente.',
            confirmText: 'Dejar de compartir',
            type: 'danger'
        });
        if (!isConfirmed) return;

        setLoading(true);
        try {
            await onUnshare(reminder.id);
        } catch (error) {
            console.error('Error unsharing reminder:', error);
            notifyError('Error al dejar de compartir. Por favor intenta de nuevo.');
        } finally {
            setLoading(false);
        }
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <FormPage
            icon={<Share2 size={22} />}
            title="Compartir"
            subtitle={`Genera un enlace público para "${reminder.title}"`}
            onBack={onClose}
        >
            <div className="space-y-6">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl flex gap-3 items-start">
                    <ShieldAlert className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" size={20} />
                    <div>
                        <Typography variant="body" as="h4" className="font-medium text-blue-900 dark:text-blue-300">Enlace público</Typography>
                        <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
                            Se generará un enlace único. "Solo ver" no requiere cuenta; "Editar"
                            le pedirá a quien abra el enlace que inicie sesión primero.
                        </p>
                    </div>
                </div>

                {isShared ? (
                    <div className="space-y-4 animate-fade-in">
                        <div className="flex items-center gap-2">
                            <span className="text-sm text-slate-500 dark:text-slate-400">Permiso actual:</span>
                            <Badge color={activePermission?.value === 'view' ? 'blue' : 'amber'}>
                                {activePermission?.label}
                            </Badge>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                Enlace Público
                            </label>
                            <div className="flex gap-2">
                                <InputControl
                                    type="text"
                                    readOnly
                                    value={shareUrl}
                                    className="flex-1 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-600 dark:text-slate-300 outline-none"
                                />
                                <Button
                                    variant="secondary"
                                    onClick={copyToClipboard}
                                    icon={copied ? <CheckCircle size={18} /> : <Copy size={18} />}
                                >
                                    {copied ? 'Copiado' : 'Copiar'}
                                </Button>
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <a
                                href={shareUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-600 hover:text-emerald-700 text-sm flex items-center gap-1 font-medium"
                            >
                                <ExternalLink size={16} /> Abrir enlace
                            </a>

                            <Button disabled
                                variant="ghost"
                                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                                onClick={handleUnshare}
                                isLoading={loading}
                            >
                                Dejar de compartir
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                Nivel de acceso
                            </label>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {PERMISSION_OPTIONS.map(option => (
                                    <div
                                        key={option.value}
                                        onClick={() => setPermission(option.value)}
                                        className={`flex items-start gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${permission === option.value
                                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                            }`}
                                    >
                                        <div className={`shrink-0 mt-0.5 ${permission === option.value ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                                            {option.icon}
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2">
                                                <p className="font-medium text-slate-900 dark:text-white text-sm">{option.label}</p>
                                                <Badge size="sm" color={option.value === 'view' ? 'blue' : 'slate'}>{option.badge}</Badge>
                                            </div>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{option.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <Button
                            className="w-full"
                            onClick={handleShare}
                            isLoading={loading}
                            icon={<Share2 size={18} />}
                        >
                            {loading ? 'Generando enlace...' : 'Generar Enlace Público'}
                        </Button>
                    </div>
                )}
            </div>
        </FormPage>
    );
};
