import React from 'react';
import { Plus, Trash2, Link2, ClipboardList } from 'lucide-react';
import type { VisitFieldSchema } from '../api/crm';

interface VisitFieldsBuilderProps {
    value: VisitFieldSchema[];
    onChange: (fields: VisitFieldSchema[]) => void;
    specKeys?: string[];
    availableSpecKeys?: string[];
    title?: string;
}

export const VisitFieldsBuilder: React.FC<VisitFieldsBuilderProps> = ({
    value = [],
    onChange,
    specKeys,
    availableSpecKeys,
    title = 'Campos de Visita & Correlación con Atributos'
}) => {
    const resolvedSpecKeys = availableSpecKeys ?? specKeys ?? [];
    const handleAdd = () => {
        onChange([
            ...value,
            {
                key: `campo_${Date.now().toString().slice(-4)}`,
                label: '',
                type: 'number',
                unit: '',
                required: false,
                targetAttribute: ''
            }
        ]);
    };

    const handleUpdate = (idx: number, patch: Partial<VisitFieldSchema>) => {
        const next = value.map((item, i) => {
            if (i !== idx) return item;
            const updated = { ...item, ...patch };
            // Auto-derive clean key when label is edited on new fields
            if (patch.label !== undefined && (!item.key || item.key.startsWith('campo_'))) {
                const slug = patch.label
                    .toLowerCase()
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .replace(/[^a-z0-9]+/g, '_')
                    .replace(/^_|_$/g, '');
                if (slug) updated.key = slug;
            }
            return updated;
        });
        onChange(next);
    };

    const handleRemove = (idx: number) => {
        onChange(value.filter((_, i) => i !== idx));
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-[#333639]">
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                    <ClipboardList className="w-3.5 h-3.5 text-amber-500" />
                    <span>{title}</span>
                </div>
                <button
                    type="button"
                    onClick={handleAdd}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-heading font-bold uppercase bg-amber-600 hover:bg-amber-500 text-white rounded-none transition-colors"
                >
                    <Plus className="w-3 h-3" />
                    <span>+ Campo de Visita</span>
                </button>
            </div>

            {value.length === 0 ? (
                <div className="p-4 text-center border border-dashed border-slate-300 dark:border-[#333639] bg-slate-50 dark:bg-[#141517]">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sin campos de visita definidos. Agregá mediciones o chequeos que el técnico completará en cada visita.
                    </p>
                </div>
            ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {value.map((field, idx) => {
                        const isSpecTarget = (field.targetAttribute || '').startsWith('spec:');
                        const currentSpecTarget = isSpecTarget ? (field.targetAttribute || '').slice(5) : '';

                        return (
                            <div
                                key={idx}
                                className="p-2.5 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] space-y-2"
                            >
                                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                    <input
                                        type="text"
                                        placeholder="Etiqueta (ej: Horómetro Leído, Tensión L1-L2)"
                                        value={field.label}
                                        onChange={(e) => handleUpdate(idx, { label: e.target.value })}
                                        className="flex-1 min-w-[160px] text-xs p-1.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                    />

                                    <select
                                        value={field.type}
                                        onChange={(e) => handleUpdate(idx, { type: e.target.value as VisitFieldSchema['type'] })}
                                        className="w-24 text-[11px] p-1.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-700 dark:text-slate-200 outline-none focus:border-amber-500 font-mono"
                                    >
                                        <option value="number">Número</option>
                                        <option value="text">Texto</option>
                                        <option value="boolean">Sí / No</option>
                                    </select>

                                    {field.type !== 'boolean' && (
                                        <input
                                            type="text"
                                            placeholder="Unidad (hs, V)"
                                            value={field.unit || ''}
                                            onChange={(e) => handleUpdate(idx, { unit: e.target.value })}
                                            className="w-24 text-[11px] p-1.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-700 dark:text-slate-200 outline-none focus:border-amber-500 font-mono text-center"
                                        />
                                    )}

                                    <label className="flex items-center gap-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(field.required)}
                                            onChange={(e) => handleUpdate(idx, { required: e.target.checked })}
                                        />
                                        <span>Req.</span>
                                    </label>

                                    <button
                                        type="button"
                                        onClick={() => handleRemove(idx)}
                                        className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors"
                                        title="Quitar campo"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                {/* Correlation row (ThingsBoard-style attribute binding) */}
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-[#2a2d31]">
                                    <div className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-amber-600 dark:text-amber-400">
                                        <Link2 className="w-3 h-3" />
                                        <span>Al cerrar OT:</span>
                                    </div>

                                    <select
                                        value={isSpecTarget ? '__spec__' : (field.targetAttribute || '')}
                                        onChange={(e) => {
                                            const v = e.target.value;
                                            if (v === '__spec__') {
                                                const defaultKey = resolvedSpecKeys[0] || field.label || 'Atributo';
                                                handleUpdate(idx, { targetAttribute: `spec:${defaultKey}` });
                                            } else {
                                                handleUpdate(idx, { targetAttribute: v });
                                            }
                                        }}
                                        className="text-[11px] p-1 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-700 dark:text-slate-200 outline-none focus:border-amber-500 font-mono"
                                    >
                                        <option value="">Solo guardar en reporte de visita</option>
                                        <option value="horometroActual">Actualizar Horómetro Actual del equipo</option>
                                        <option value="__spec__">Actualizar parámetro fijo del equipo (spec)</option>
                                    </select>

                                    {isSpecTarget && (
                                        <input
                                            type="text"
                                            list={`spec-keys-list-${idx}`}
                                            placeholder="Nombre del parámetro fijo (ej: Nivel Combustible)"
                                            value={currentSpecTarget}
                                            onChange={(e) => handleUpdate(idx, { targetAttribute: `spec:${e.target.value}` })}
                                            className="flex-1 min-w-[160px] text-[11px] p-1 border border-amber-500/50 bg-white dark:bg-[#1e2022] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                        />
                                    )}
                                    {isSpecTarget && resolvedSpecKeys.length > 0 && (
                                        <datalist id={`spec-keys-list-${idx}`}>
                                            {resolvedSpecKeys.map((k) => (
                                                <option key={k} value={k} />
                                            ))}
                                        </datalist>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
