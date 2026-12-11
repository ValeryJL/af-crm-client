import React, { useState, useEffect } from 'react';
import { crmApi } from '../api/crm';
import type { WorkOrderDto, EquipmentDto, VisitFieldSchema } from '../api/crm';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, CheckCircle2, Wrench, Gauge, FileText, Link2, HardHat, Settings2, Play, AlertTriangle, Calendar, User
} from 'lucide-react';

export function WorkOrderReport() {
    const { id } = useParams<{ id: string }>();
    const [order, setOrder] = useState<WorkOrderDto | null>(null);
    const [equipments, setEquipments] = useState<EquipmentDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const navigate = useNavigate();

    // Dynamic per-equipment report state: equipmentId -> { fieldKey: value }
    // Starts completely EMPTY (no hardcoded defaults!) unless already saved on the OT
    const [equipmentReports, setEquipmentReports] = useState<Record<string, Record<string, any>>>({});
    const [repuestosReemplazados, setRepuestosReemplazados] = useState<Record<string, boolean>>({});
    const [firmaNombre, setFirmaNombre] = useState<string>('');
    const [firmaDni, setFirmaDni] = useState<string>('');
    const [observaciones, setObservaciones] = useState<string>('');

    useEffect(() => {
        if (id) loadData(parseInt(id, 10));
    }, [id]);

    const loadData = async (orderId: number) => {
        try {
            setLoading(true);
            const woRes = await crmApi.getWorkOrderById(orderId);
            const wo = woRes.data;
            setOrder(wo);

            if (wo.equipments && wo.equipments.length > 0) {
                setEquipments(wo.equipments);
            } else if (wo.serviceId) {
                const sRes = await crmApi.getServiceById(wo.serviceId);
                setEquipments(sRes.data.equipments || []);
            }

            if (wo.formDataReporte?.equipmentReports) {
                setEquipmentReports(wo.formDataReporte.equipmentReports);
            }
            if (wo.partesReemplazadas) {
                const parsedParts: Record<string, boolean> = {};
                Object.entries(wo.partesReemplazadas).forEach(([k, v]) => {
                    parsedParts[k] = Boolean(v);
                });
                setRepuestosReemplazados(parsedParts);
            }
            if (wo.firmaClienteNombre) setFirmaNombre(wo.firmaClienteNombre);
            if (wo.firmaClienteDni) setFirmaDni(wo.firmaClienteDni);
            if (wo.observacionesCierre) setObservaciones(wo.observacionesCierre);
        } catch (e) {
            console.error('Error loading report:', e);
        } finally {
            setLoading(false);
        }
    };

    const setFieldValue = (eqId: number, fieldKey: string, val: any) => {
        const keyStr = String(eqId);
        setEquipmentReports((prev) => ({
            ...prev,
            [keyStr]: {
                ...(prev[keyStr] || {}),
                [fieldKey]: val
            }
        }));
    };

    const handleStartVisit = async () => {
        if (!order?.id) return;
        try {
            setSaving(true);
            await crmApi.updateWorkOrderStatus(order.id, 'EN_CURSO');
            await loadData(order.id);
        } catch (e: any) {
            console.error('Error starting work order:', e);
            alert(e.response?.data?.message || 'No se pudo iniciar la orden de trabajo.');
        } finally {
            setSaving(false);
        }
    };

    const handleCompleteReport = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!order?.id) return;
        if (order.estado !== 'EN_CURSO') {
            alert('Solo se puede cerrar una Orden de Trabajo que esté EN_CURSO.');
            return;
        }

        try {
            setSaving(true);
            const reportPayload: Partial<WorkOrderDto> = {
                formDataReporte: {
                    equipmentReports,
                    timestamp: new Date().toISOString()
                },
                partesReemplazadas: repuestosReemplazados,
                firmaClienteNombre: firmaNombre,
                firmaClienteDni: firmaDni,
                observacionesCierre: observaciones
            };

            await crmApi.completeWorkOrder(order.id, reportPayload);
            alert('¡Orden de trabajo completada! SLA, atributos correlacionados y consumibles actualizados.');
            navigate(-1);
        } catch (e: any) {
            console.error('Error completing work order:', e);
            alert(e.response?.data?.message || 'Error al cerrar la orden de trabajo.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="py-16 text-center text-xs font-mono text-slate-400 uppercase tracking-widest">Cargando reporte de campo...</div>;
    }
    if (!order) {
        return <div className="py-16 text-center text-slate-400 text-xs">Orden de trabajo no encontrada</div>;
    }

    const isCompleted = order.estado === 'COMPLETADA';
    const isInProgress = order.estado === 'EN_CURSO';
    const isCancelled = order.estado === 'CANCELADA';
    const canStartFromReport = order.estado === 'ASIGNADA' && Boolean(order.fechaProgramada) && Boolean(order.tecnicoId);
    const isFormLocked = !isInProgress;

    const renderFieldInput = (eqId: number, field: VisitFieldSchema, currentVal: any) => {
        if (field.type === 'boolean') {
            const strVal = currentVal === true ? 'true' : currentVal === false ? 'false' : '';
            return (
                <select
                    disabled={isFormLocked}
                    required={Boolean(field.required)}
                    value={strVal}
                    onChange={(e) => {
                        const v = e.target.value;
                        setFieldValue(eqId, field.key, v === '' ? undefined : v === 'true');
                    }}
                    className="w-full text-xs font-mono p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
                >
                    <option value="">-- Seleccionar --</option>
                    <option value="true">Sí / OK</option>
                    <option value="false">No / Con novedad</option>
                </select>
            );
        }

        if (field.type === 'number') {
            return (
                <input
                    type="number"
                    step="any"
                    disabled={isFormLocked}
                    required={Boolean(field.required)}
                    placeholder={field.unit ? `Ingresar (${field.unit})` : 'Ingresar valor'}
                    value={currentVal ?? ''}
                    onChange={(e) => setFieldValue(eqId, field.key, e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full text-xs font-mono font-bold p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
                />
            );
        }

        return (
            <input
                type="text"
                disabled={isFormLocked}
                required={Boolean(field.required)}
                placeholder={field.unit ? `Ingresar (${field.unit})` : 'Ingresar valor'}
                value={currentVal ?? ''}
                onChange={(e) => setFieldValue(eqId, field.key, e.target.value)}
                className="w-full text-xs font-mono p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
            />
        );
    };

    return (
        <div className="max-w-4xl mx-auto space-y-5 pb-12 animate-fade-in">
            {/* Top Navigation */}
            <div className="flex items-center gap-3 pb-4 border-b border-slate-300 dark:border-[#333639]">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-200 dark:hover:bg-[#282a2d] rounded-none transition-colors"
                    title="Volver"
                >
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-none border border-amber-500/30">
                            {order.numeroOt}
                        </span>
                        <span className={`font-mono text-[10px] font-black uppercase px-2 py-0.5 border ${
                            isCompleted
                                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                                : isInProgress
                                    ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                                    : isCancelled
                                        ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                        : 'bg-slate-200 dark:bg-[#25282c] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#333639]'
                        }`}>
                            {order.estado}
                        </span>
                        <h1 className="text-xl sm:text-2xl font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                            Reporte Técnico de Visita
                        </h1>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono">
                        {order.clientRazonSocial} — {order.serviceNombre} ({order.direccionFisica || 'Sin dirección'})
                    </p>
                    <div className="flex flex-wrap items-center gap-4 mt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-amber-500" />
                            {order.fechaProgramada ? order.fechaProgramada.replace('T', ' ').slice(0, 16) : 'Sin fecha programada'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-amber-500" />
                            {order.tecnicoNombre || 'Sin técnico asignado'}
                        </span>
                    </div>
                </div>
            </div>

            {isCompleted && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-none flex items-center gap-3 text-emerald-400">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span className="text-xs font-mono font-bold">
                        Orden completada (solo lectura). El ciclo SLA, los atributos correlacionados de los equipos y los repuestos reemplazados fueron actualizados.
                    </span>
                </div>
            )}

            {isCancelled && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-none flex items-center gap-3 text-rose-400">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span className="text-xs font-mono font-bold">
                        Esta orden está CANCELADA y no puede iniciarse ni completarse.
                    </span>
                </div>
            )}

            {!isCompleted && !isInProgress && !isCancelled && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-none flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                        <div className="text-xs font-mono">
                            <p className="font-bold uppercase">Reporte bloqueado hasta iniciar la visita</p>
                            {canStartFromReport ? (
                                <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                                    La OT tiene fecha y técnico asignado. Iniciala en <strong>EN_CURSO</strong> para habilitar la carga de mediciones y el cierre.
                                </p>
                            ) : (
                                <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                                    Para poder iniciar y completar esta OT primero debés asignar:{' '}
                                    <strong>
                                        {[
                                            !order.fechaProgramada ? 'Fecha programada' : '',
                                            !order.tecnicoId ? 'Técnico asignado' : ''
                                        ].filter(Boolean).join(' y ')}
                                    </strong>{' '}
                                    desde el Planificador Semanal o el listado de OTs.
                                </p>
                            )}
                        </div>
                    </div>
                    {canStartFromReport && (
                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleStartVisit}
                            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase tracking-wider shrink-0 disabled:opacity-50"
                        >
                            <Play className="w-3.5 h-3.5" />
                            <span>Iniciar Visita (En Curso)</span>
                        </button>
                    )}
                </div>
            )}

            <form onSubmit={handleCompleteReport} className="space-y-5">
                {/* 1. Equipos de la Sede y sus Campos Dinámicos de Visita */}
                {equipments.length === 0 ? (
                    <div className="bg-white dark:bg-[#1e2022] p-6 border border-slate-300 dark:border-[#333639] text-center space-y-2">
                        <HardHat className="w-8 h-8 text-slate-400 mx-auto" />
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Esta sede no tiene equipos cargados todavía. Podés completar las observaciones y firma para cerrar la orden.
                        </p>
                    </div>
                ) : (
                    equipments.map((eq) => {
                        const eqId = eq.id!;
                        const eqValues = equipmentReports[String(eqId)] || {};
                        const visitFields = eq.effectiveVisitFields || eq.visitFields || [];
                        const hasCorrelatedHorometroField = visitFields.some(f => f.targetAttribute === 'horometroActual');
                        const showFallbackHorometro = Boolean(eq.hasHorometro) && !hasCorrelatedHorometroField;
                        const parts = eq.parts || [];

                        return (
                            <div key={eqId} className="bg-white dark:bg-[#1e2022] p-5 border border-slate-300 dark:border-[#333639] shadow-xs space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-[#333639]">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Gauge className="w-4 h-4 text-amber-500" />
                                            <h2 className="text-sm font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                                                {eq.nombre}
                                            </h2>
                                            {eq.profileNombre && (
                                                <span className="px-2 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/30 text-[10px] font-mono font-bold uppercase">
                                                    {eq.profileNombre}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                                            {[eq.marca, eq.modelo, eq.numeroSerie ? `S/N: ${eq.numeroSerie}` : ''].filter(Boolean).join(' · ') || 'Sin datos de placa'}
                                            {eq.horometroActual != null && ` · Horómetro actual: ${eq.horometroActual} hs`}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => navigate(`/equipments/${eqId}`)}
                                        className="flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-amber-500"
                                    >
                                        <Settings2 className="w-3.5 h-3.5" />
                                        <span>Configurar equipo</span>
                                    </button>
                                </div>

                                {/* Campos asignados al equipo (sin defaults precargados) */}
                                {visitFields.length === 0 && !showFallbackHorometro ? (
                                    <div className="p-3 bg-slate-50 dark:bg-[#141517] border border-dashed border-slate-300 dark:border-[#333639] text-xs text-slate-500 dark:text-slate-400">
                                        Este equipo no tiene campos de visita asignados. Asignale un <strong>Perfil de Equipo</strong> o campos propios desde su ficha técnica para relevar mediciones aquí.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                        {showFallbackHorometro && (
                                            <div>
                                                <label className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                                    <span>Horómetro Leído (hs)</span>
                                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-500 font-normal">
                                                        <Link2 className="w-3 h-3" /> Horómetro
                                                    </span>
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    disabled={isFormLocked}
                                                    placeholder="Opcional (hs)"
                                                    value={eqValues.__horometroActual ?? ''}
                                                    onChange={(e) => setFieldValue(eqId, '__horometroActual', e.target.value === '' ? '' : parseFloat(e.target.value))}
                                                    className="w-full text-xs font-mono font-bold p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
                                                />
                                            </div>
                                        )}

                                        {visitFields.map((field) => (
                                            <div key={field.key}>
                                                <label className="flex items-center justify-between gap-1 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                                    <span className="truncate">
                                                        {field.label}{field.unit ? ` (${field.unit})` : ''}{field.required ? ' *' : ''}
                                                    </span>
                                                    {field.targetAttribute && (
                                                        <span
                                                            className="inline-flex items-center gap-0.5 text-[10px] text-amber-500 font-normal shrink-0"
                                                            title={`Al cerrar la OT actualiza ${field.targetAttribute}`}
                                                        >
                                                            <Link2 className="w-3 h-3" />
                                                            {field.targetAttribute === 'horometroActual' ? 'Horómetro' : field.targetAttribute.replace('spec:', '')}
                                                        </span>
                                                    )}
                                                </label>
                                                {renderFieldInput(eqId, field, eqValues[field.key])}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Consumibles / Repuestos de este equipo */}
                                {parts.length > 0 && (
                                    <div className="pt-3 border-t border-slate-200 dark:border-[#333639] space-y-2">
                                        <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                                            <Wrench className="w-3.5 h-3.5 text-amber-500" />
                                            <span>Repuestos / Consumibles reemplazados en esta visita</span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {parts.map((part) => {
                                                const partKey = String(part.id);
                                                const checked = Boolean(repuestosReemplazados[partKey]);
                                                return (
                                                    <label
                                                        key={part.id}
                                                        className={`flex items-start gap-2.5 p-2.5 border cursor-pointer transition-colors ${
                                                            checked
                                                                ? 'bg-amber-500/10 border-amber-500'
                                                                : 'bg-slate-50 dark:bg-[#141517] border-slate-200 dark:border-[#333639]'
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            disabled={isFormLocked}
                                                            checked={checked}
                                                            onChange={(e) => setRepuestosReemplazados(prev => ({
                                                                ...prev,
                                                                [partKey]: e.target.checked
                                                            }))}
                                                            className="mt-0.5"
                                                        />
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                {part.nombreParte}
                                                                {part.codigoRepuesto && <span className="font-mono text-[10px] text-slate-400 ml-1">({part.codigoRepuesto})</span>}
                                                            </div>
                                                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap gap-2 mt-0.5">
                                                                {part.vidaUtilHoras && part.porcentajeVidaHoras != null && (
                                                                    <span className={part.porcentajeVidaHoras >= 90 ? 'text-rose-500 font-bold' : part.porcentajeVidaHoras >= 80 ? 'text-amber-500 font-bold' : ''}>
                                                                        Horas: {Math.round(part.horasUsadas || 0)}/{part.vidaUtilHoras} hs ({part.porcentajeVidaHoras}%)
                                                                    </span>
                                                                )}
                                                                {part.fechaVencimientoEstimada && (
                                                                    <span>Vence: {part.fechaVencimientoEstimada}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}

                {/* 2. Observaciones y Firma de Conformidad */}
                <div className="bg-white dark:bg-[#1e2022] p-5 border border-slate-300 dark:border-[#333639] shadow-xs space-y-4">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-[#333639]">
                        <FileText className="w-4 h-4 text-amber-500" />
                        <h2 className="text-xs font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                            Cierre y Conformidad del Cliente
                        </h2>
                    </div>

                    <div>
                        <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                            Observaciones Técnicas / Tareas Realizadas
                        </label>
                        <textarea
                            rows={3}
                            disabled={isFormLocked}
                            value={observaciones}
                            onChange={(e) => setObservaciones(e.target.value)}
                            placeholder="Detalle de trabajos realizados, anomalías detectadas o recomendaciones..."
                            className="w-full text-xs p-2.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                Nombre y Apellido (Recepción Cliente)
                            </label>
                            <input
                                type="text"
                                disabled={isFormLocked}
                                value={firmaNombre}
                                onChange={(e) => setFirmaNombre(e.target.value)}
                                placeholder="Persona que recibe el servicio"
                                className="w-full text-xs p-2.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                DNI / Legajo
                            </label>
                            <input
                                type="text"
                                disabled={isFormLocked}
                                value={firmaDni}
                                onChange={(e) => setFirmaDni(e.target.value)}
                                placeholder="Opcional"
                                className="w-full text-xs font-mono p-2.5 border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500 disabled:opacity-60"
                            />
                        </div>
                    </div>
                </div>

                {isInProgress && (
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="px-4 py-2.5 text-xs font-bold uppercase text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-black text-xs uppercase tracking-wider shadow-sm disabled:opacity-50"
                        >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{saving ? 'Cerrando OT...' : 'Completar y Cerrar Orden de Trabajo'}</span>
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
}
