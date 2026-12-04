import {ActionControl} from '../../../form-controls.tsx';
import {InputControl} from '../../../form-controls.tsx';
import React, { useState, useRef, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { formatCurrency } from '../../utils/format.ts';

interface InlineEditableCurrencyProps {
    style?: React.CSSProperties;
    value: number;
    onSave: (newValue: number) => Promise<void> | void;
    className?: string; // Class for the view mode text
    inputClassName?: string; // Class for the input
    prefix?: string;
    suffix?: string;
    isCurrency?: boolean;
}

export const InlineEditableCurrency: React.FC<InlineEditableCurrencyProps> = ({
    style,
    value,
    onSave,
    className = "",
    inputClassName = "",
    prefix = "",
    suffix = "",
    isCurrency = true
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [inputValue, setInputValue] = useState(value.toLocaleString('es-ES'));
    const inputRef = useRef<HTMLInputElement>(null);
    const triggerRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [isEditing]);

    const handleStartEdit = (e: React.SyntheticEvent) => {
        e.stopPropagation();
        setInputValue(value.toLocaleString('es-ES'));
        setIsEditing(true);
    };

    const handleCancel = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        setIsEditing(false);
        setInputValue(value.toLocaleString('es-ES'));
    };

    const handleSave = async (e?: React.MouseEvent) => {
        e?.stopPropagation();
        // Remove thousands separators (dots) before parsing
        const rawValue = inputValue.replace(/\./g, '').replace(/,/g, '.');
        const newValue = parseFloat(rawValue);

        if (!isNaN(newValue) && newValue !== value) {
            try { await onSave(newValue); } catch { return; }
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSave();
        } else if (e.key === 'Escape') {
            handleCancel();
            requestAnimationFrame(() => triggerRef.current?.focus());
        }
    };

    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (isEditing && containerRef.current && !containerRef.current.contains(event.target as Node)) {
                handleCancel();
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isEditing]);

    if (isEditing) {
        return (
            <div ref={containerRef} className="flex items-center gap-1 z-50 relative" onClick={(e) => e.stopPropagation()}>
                <InputControl
                    ref={inputRef}
                    type="text" aria-label="Importe"
                    value={inputValue}
                    onChange={(e) => {
                        // Allow only numbers
                        const rawValue = e.target.value.replace(/\D/g, '');
                        if (rawValue === '') {
                            setInputValue('');
                            return;
                        }
                        // Format with thousands separator
                        const formatted = Number(rawValue).toLocaleString('es-ES');
                        setInputValue(formatted);
                    }}
                    onKeyDown={handleKeyDown}
                    className={`border border-emerald-500 rounded-xl px-1 py-0 text-sm font-semibold w-28 outline-none focus:ring-1 focus:ring-emerald-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white ${inputClassName}`}
                />
                <ActionControl
                    aria-label="Guardar importe" onClick={handleSave}
                    className="p-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-sm transition-colors"
                >
                    <Check size={14} />
                </ActionControl>
                <ActionControl
                    aria-label="Cancelar edición" onClick={handleCancel}
                    className="p-1 bg-gray-200 hover:bg-gray-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-gray-500 dark:text-gray-300 rounded-xl shadow-sm transition-colors"
                >
                    <X size={14} />
                </ActionControl>
            </div>
        );
    }

    return (
        <span
            ref={triggerRef}
            role="button" tabIndex={0} aria-label="Editar importe"
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleStartEdit(event); } }}
            style={style} onClick={handleStartEdit}
            className={`cursor-text hover:bg-gray-100 dark:hover:bg-slate-800 px-1 -mx-1 rounded-xl transition-colors border border-transparent hover:border-gray-200 dark:hover:border-slate-700 ${className}`}
            title="Haz click para editar"
        >
            {prefix}{isCurrency ? formatCurrency(value) : value}{suffix}
        </span>
    );
};
