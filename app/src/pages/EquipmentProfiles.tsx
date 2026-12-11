import React, { useState, useEffect } from 'react';
import { crmApi } from '../api/crm';
import type { EquipmentProfileDto, FixedFieldSchema, VisitFieldSchema } from '../api/crm';
import { Layers, Plus, Edit3, Trash2, X, Gauge, Sparkles, Link2, Sliders } from 'lucide-react';
import { VisitFieldsBuilder } from '../components/VisitFieldsBuilder';

const PROFILE_PRESETS: Record<string, EquipmentProfileDto> = {
    generador: {
        nombre: 'Grupo Electrógeno',
        descripcion: 'Equipos generadores con horómetro, parámetros eléctricos y chequeo de motor.',
        hasHorometro: true,
        fixedFieldSchemas: [
            { key: 'Potencia Nominal', label: 'Potencia Nominal', type: 'number', unit: 'kVA' },
            { key: 'Tensión Nominal', label: 'Tensión Nominal', type: 'text', unit: 'V' },
            { key: 'Tipo de Combustible', label: 'Tipo de Combustible', type: 'text', unit: '' },
            { key: 'Módulo de Control', label: 'Módulo de Control', type: 'text', unit: '' }
        ],
        visitFieldSchemas: [
            { key: 'horometro_leido', label: 'Horómetro Leído', type: 'number', unit: 'hs', required: false, targetAttribute: 'horometroActual' },
            { key: 'tension_salida', label: 'Tensión de Salida', type: 'text', unit: 'V', required: false, targetAttribute: '' },
            { key: 'frecuencia', label: 'Frecuencia', type: 'number', unit: 'Hz', required: false, targetAttribute: '' },
            { key: 'presion_aceite', label: 'Presión de Aceite', type: 'number', unit: 'bar', required: false, targetAttribute: '' },
            { key: 'temp_motor', label: 'Temperatura Motor', type: 'number', unit: '°C', required: false, targetAttribute: '' },
            { key: 'nivel_combustible', label: 'Nivel de Combustible', type: 'number', unit: '%', required: false, targetAttribute: 'spec:Nivel de Combustible' }
        ]
    },
    tablero: {
        nombre: 'Tablero Eléctrico / ATS',
        descripcion: 'Tableros de transferencia automática o distribución (sin horómetro).',
        hasHorometro: false,
        fixedFieldSchemas: [
            { key: 'Corriente Nominal', label: 'Corriente Nominal', type: 'number', unit: 'A' },
            { key: 'Tensión de Trabajo', label: 'Tensión de Trabajo', type: 'text', unit: 'V' }
        ],
        visitFieldSchemas: [
            { key: 'termografia_ok', label: 'Termografía sin puntos calientes', type: 'boolean', required: false, targetAttribute: '' },
            { key: 'ajuste_borneras', label: 'Ajuste de borneras verificado', type: 'boolean', required: false, targetAttribute: '' },
            { key: 'prueba_transferencia', label: 'Prueba de transferencia ATS', type: 'boolean', required: false, targetAttribute: '' }
        ]
    },
    bomba: {
        nombre: 'Bomba Industrial / Presurizadora',
        descripcion: 'Sistemas de bombeo de agua o incendios.',
        hasHorometro: false,
        fixedFieldSchemas: [
            { key: 'Caudal Nominal', label: 'Caudal Nominal', type: 'number', unit: 'm³/h' },
            { key: 'Presión de Trabajo', label: 'Presión de Trabajo', type: 'number', unit: 'bar' }
        ],
        visitFieldSchemas: [
            { key: 'presion_descarga', label: 'Presión de Descarga', type: 'number', unit: 'bar', required: false, targetAttribute: '' },
            { key: 'corriente_motor', label: 'Corriente del Motor', type: 'number', unit: 'A', required: false, targetAttribute: '' },
            { key: 'fugas_sello', label: 'Sin fugas en sello mecánico', type: 'boolean', required: false, targetAttribute: '' }
        ]
    }
};

export function EquipmentProfiles() {
    const [profiles, setProfiles] = useState<EquipmentProfileDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<EquipmentProfileDto | null>(null);
    const [saving, setSaving] = useState(false);

    const [nombre, setNombre] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [hasHorometro, setHasHorometro] = useState(false);
    const [fixedFields, setFixedFields] = useState<FixedFieldSchema[]>([]);
    const [visitFields, setVisitFields] = useState<VisitFieldSchema[]>([]);

    useEffect(() => {
        loadProfiles();
    }, []);

    const loadProfiles = async () => {
        try {
            setLoading(true);
            const res = await crmApi.getEquipmentProfiles();
            setProfiles(res.data);
        } catch (e) {
            console.error('Error loading profiles:', e);
        } finally {
            setLoading(false);
        }
    };

    const openCreate = (preset?: EquipmentProfileDto) => {
        setEditing(null);
        setNombre(preset?.nombre || '');
        setDescripcion(preset?.descripcion || '');
        setHasHorometro(Boolean(preset?.hasHorometro));
        setFixedFields(preset?.fixedFieldSchemas ? JSON.parse(JSON.stringify(preset.fixedFieldSchemas)) : []);
        setVisitFields(preset?.visitFieldSchemas ? JSON.parse(JSON.stringify(preset.visitFieldSchemas)) : []);
        setShowModal(true);
    };

    const openEdit = (p: EquipmentProfileDto) => {
        setEditing(p);
        setNombre(p.nombre || '');
        setDescripcion(p.descripcion || '');
        setHasHorometro(Boolean(p.hasHorometro));
        setFixedFields(p.fixedFieldSchemas ? JSON.parse(JSON.stringify(p.fixedFieldSchemas)) : []);
        setVisitFields(p.visitFieldSchemas ? JSON.parse(JSON.stringify(p.visitFieldSchemas)) : []);
        setShowModal(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!nombre.trim()) return;

        const cleanFixed = fixedFields
            .filter(f => (f.label || f.key || '').trim() !== '')
            .map(f => ({
                ...f,
                key: (f.key || f.label).trim(),
                label: (f.label || f.key).trim()
            }));

        const cleanVisit = visitFields
            .filter(f => (f.label || f.key || '').trim() !== '')
            .map(f => ({
                ...f,
                key: (f.key || f.label).trim(),
                label: (f.label || f.key).trim()
            }));

        const payload: EquipmentProfileDto = {
            nombre: nombre.trim(),
            descripcion: descripcion.trim(),
            hasHorometro,
            fixedFieldSchemas: cleanFixed,
            visitFieldSchemas: cleanVisit
        };

        try {
            setSaving(true);
            if (editing?.id) {
                await crmApi.updateEquipmentProfile(editing.id, payload);
            } else {
                await crmApi.createEquipmentProfile(payload);
            }
            setShowModal(false);
            loadProfiles();
        } catch (err) {
            console.error('Error saving profile:', err);
            alert('Error al guardar el perfil de equipo.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (p: EquipmentProfileDto) => {
        if (!p.id || !confirm(`¿Eliminar el perfil "${p.nombre}"? Los equipos existentes mantendrán sus datos.`)) return;
        try {
            await crmApi.deleteEquipmentProfile(p.id);
            loadProfiles();
        } catch (err) {
            console.error('Error deleting profile:', err);
        }
    };

    const addFixedField = () => {
        setFixedFields([
            ...fixedFields,
            { key: '', label: '', type: 'text', unit: '' }
        ]);
    };

    const updateFixedField = (idx: number, patch: Partial<FixedFieldSchema>) => {
        setFixedFields(fixedFields.map((f, i) => {
            if (i !== idx) return f;
            const next = { ...f, ...patch };
            if (patch.label !== undefined) next.key = patch.label;
            return next;
        }));
    };

    const removeFixedField = (idx: number) => {
        setFixedFields(fixedFields.filter((_, i) => i !== idx));
    };

    return (
        <div className="space-y-5 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-300 dark:border-[#333639]">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-6 bg-amber-500 inline-block"></span>
                        <h1 className="text-xl sm:text-2xl font-heading font-black tracking-tight text-slate-800 dark:text-slate-100 uppercase">
                            Perfiles de Equipo (Asset Profiles)
                        </h1>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Definí atributos fijos opcionales, campos a relevar en cada visita y qué valores actualizan al equipo al cerrar la OT.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => openCreate(PROFILE_PRESETS.generador)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-[#1e2022] dark:hover:bg-[#282a2d] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-[#333639] font-mono font-bold text-[11px] uppercase transition-colors"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>+ Plantilla Generador</span>
                    </button>
                    <button
                        onClick={() => openCreate(PROFILE_PRESETS.tablero)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-[#1e2022] dark:hover:bg-[#282a2d] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-[#333639] font-mono font-bold text-[11px] uppercase transition-colors"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>+ Plantilla Tablero</span>
                    </button>
                    <button
                        onClick={() => openCreate()}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase tracking-wider transition-colors shadow-xs"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nuevo Perfil</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="py-16 text-center text-xs font-mono text-slate-400 uppercase tracking-widest">
                    Cargando perfiles de equipo...
                </div>
            ) : profiles.length === 0 ? (
                <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] p-12 text-center space-y-3">
                    <Layers className="w-10 h-10 text-slate-400 mx-auto" />
                    <h3 className="text-sm font-heading font-bold text-slate-700 dark:text-slate-200 uppercase">
                        No hay perfiles de equipo configurados
                    </h3>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                        Creá un perfil (por ejemplo "Grupo Electrógeno", "Tablero ATS" o "Bomba") para reutilizar campos fijos y formularios de visita en múltiples equipos.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                        <button
                            onClick={() => openCreate(PROFILE_PRESETS.generador)}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs uppercase"
                        >
                            Crear desde Plantilla Generador
                        </button>
                        <button
                            onClick={() => openCreate(PROFILE_PRESETS.bomba)}
                            className="px-3 py-1.5 bg-slate-200 dark:bg-[#282a2d] text-slate-800 dark:text-slate-100 font-bold text-xs uppercase"
                        >
                            Crear desde Plantilla Bomba
                        </button>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {profiles.map((p) => (
                        <div
                            key={p.id}
                            className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] p-5 shadow-xs space-y-4"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-base font-heading font-black text-slate-800 dark:text-slate-100 uppercase">
                                            {p.nombre}
                                        </h3>
                                        {p.hasHorometro && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500/15 text-amber-500 border border-amber-500/30 font-mono text-[10px] font-bold uppercase">
                                                <Gauge className="w-3 h-3" /> Horómetro
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        {p.descripcion || 'Sin descripción'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() => openEdit(p)}
                                        className="p-1.5 text-slate-400 hover:text-amber-500 transition-colors"
                                        title="Editar perfil"
                                    >
                                        <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(p)}
                                        className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors"
                                        title="Eliminar perfil"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-[#333639]">
                                <div>
                                    <div className="text-[10px] font-mono font-bold uppercase text-slate-400 mb-1.5">
                                        Atributos Fijos ({p.fixedFieldSchemas?.length || 0})
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {(p.fixedFieldSchemas || []).length === 0 ? (
                                            <span className="text-[11px] text-slate-400 italic">Opcional / libre</span>
                                        ) : (
                                            (p.fixedFieldSchemas || []).map((f, idx) => (
                                                <span key={idx} className="px-2 py-0.5 bg-slate-100 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] text-[11px] font-mono text-slate-700 dark:text-slate-300">
                                                    {f.label}{f.unit ? ` (${f.unit})` : ''}
                                                </span>
                                            ))
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <div className="text-[10px] font-mono font-bold uppercase text-slate-400 mb-1.5">
                                        Campos de Visita ({p.visitFieldSchemas?.length || 0})
                                    </div>
                                    <div className="space-y-1">
                                        {(p.visitFieldSchemas || []).length === 0 ? (
                                            <span className="text-[11px] text-slate-400 italic">Sin campos de visita</span>
                                        ) : (
                                            (p.visitFieldSchemas || []).map((vf, idx) => (
                                                <div key={idx} className="flex items-center justify-between gap-2 text-[11px] font-mono bg-slate-50 dark:bg-[#141517] px-2 py-1 border border-slate-200 dark:border-[#333639]">
                                                    <span className="text-slate-700 dark:text-slate-200 truncate">
                                                        {vf.label}{vf.unit ? ` (${vf.unit})` : ''}
                                                    </span>
                                                    {vf.targetAttribute && (
                                                        <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-500 shrink-0" title={`Actualiza ${vf.targetAttribute}`}>
                                                            <Link2 className="w-3 h-3" />
                                                            {vf.targetAttribute === 'horometroActual' ? 'Horómetro' : vf.targetAttribute.replace('spec:', '')}
                                                        </span>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal Crear / Editar Perfil */}
            {showModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] w-full max-w-3xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-[#333639] mb-4">
                            <h2 className="text-sm font-heading font-black text-slate-900 dark:text-slate-100 uppercase">
                                {editing ? `Editar Perfil: ${editing.nombre}` : 'Nuevo Perfil de Equipo'}
                            </h2>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                                        Nombre del Perfil *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={nombre}
                                        onChange={(e) => setNombre(e.target.value)}
                                        placeholder="Ej: Grupo Electrógeno, Tablero ATS, Bomba"
                                        className="w-full text-xs p-2 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500"
                                    />
                                </div>
                                <div className="flex items-end">
                                    <label className="flex items-center gap-2 p-2 w-full border border-slate-300 dark:border-[#333639] bg-slate-50 dark:bg-[#141517] cursor-pointer text-xs font-mono text-slate-700 dark:text-slate-200">
                                        <input
                                            type="checkbox"
                                            checked={hasHorometro}
                                            onChange={(e) => setHasHorometro(e.target.checked)}
                                        />
                                        <span>Este tipo de equipo usa Horómetro (opcional)</span>
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                                    Descripción
                                </label>
                                <input
                                    type="text"
                                    value={descripcion}
                                    onChange={(e) => setDescripcion(e.target.value)}
                                    placeholder="Breve descripción del tipo de activo"
                                    className="w-full text-xs p-2 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            {/* Fixed Attributes Schema */}
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-[#333639]">
                                    <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                                        <Sliders className="w-3.5 h-3.5 text-amber-500" />
                                        <span>Atributos Fijos Sugeridos (Opcionales en el Equipo)</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addFixedField}
                                        className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-heading font-bold uppercase bg-slate-200 hover:bg-slate-300 dark:bg-[#282a2d] dark:hover:bg-[#333639] text-slate-800 dark:text-slate-100"
                                    >
                                        <Plus className="w-3 h-3" />
                                        <span>+ Atributo Fijo</span>
                                    </button>
                                </div>

                                {fixedFields.length === 0 ? (
                                    <p className="text-xs text-slate-400 italic">Sin atributos fijos sugeridos.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {fixedFields.map((ff, idx) => (
                                            <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639]">
                                                <input
                                                    type="text"
                                                    placeholder="Nombre del atributo (ej: Potencia Nominal)"
                                                    value={ff.label}
                                                    onChange={(e) => updateFixedField(idx, { label: e.target.value })}
                                                    className="flex-1 min-w-[160px] text-xs p-1.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-900 dark:text-slate-100 font-mono"
                                                />
                                                <select
                                                    value={ff.type}
                                                    onChange={(e) => updateFixedField(idx, { type: e.target.value as FixedFieldSchema['type'] })}
                                                    className="w-24 text-[11px] p-1.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-700 dark:text-slate-200 font-mono"
                                                >
                                                    <option value="text">Texto</option>
                                                    <option value="number">Número</option>
                                                    <option value="boolean">Sí / No</option>
                                                </select>
                                                <input
                                                    type="text"
                                                    placeholder="Unidad (kVA)"
                                                    value={ff.unit || ''}
                                                    onChange={(e) => updateFixedField(idx, { unit: e.target.value })}
                                                    className="w-24 text-[11px] p-1.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#1e2022] text-slate-700 dark:text-slate-200 font-mono text-center"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeFixedField(idx)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-500"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Visit Fields + Correlation Builder */}
                            <VisitFieldsBuilder
                                value={visitFields}
                                onChange={setVisitFields}
                                specKeys={fixedFields.map(f => f.label || f.key).filter(Boolean)}
                            />

                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#333639]">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 text-xs font-bold uppercase text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase tracking-wider disabled:opacity-50"
                                >
                                    {saving ? 'Guardando...' : 'Guardar Perfil'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
