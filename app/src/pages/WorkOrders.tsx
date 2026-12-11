import React, { useState, useEffect } from 'react';
import { crmApi } from '../api/crm';
import type { WorkOrderDto, ServiceDto } from '../api/crm';
import {
    Plus, Play, Check, ArrowUpRight, Calendar, Kanban, Table as TableIcon, X, Edit3, Trash2, User, AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function WorkOrders() {
    const [orders, setOrders] = useState<WorkOrderDto[]>([]);
    const [services, setServices] = useState<ServiceDto[]>([]);
    const [technicians, setTechnicians] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'KANBAN' | 'TABLE'>('KANBAN');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingOrder, setEditingOrder] = useState<WorkOrderDto | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [orderForm, setOrderForm] = useState<Partial<WorkOrderDto>>({
        serviceId: undefined,
        tipo: 'PREVENTIVO',
        estado: 'PENDIENTE',
        descripcion: '',
        fechaProgramada: '',
        tecnicoId: undefined
    });
    const navigate = useNavigate();

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [woRes, servRes, techRes] = await Promise.all([
                crmApi.getWorkOrders(),
                crmApi.getServices(),
                crmApi.getUsers().catch(() => ({ data: [] }))
            ]);
            setOrders(woRes.data);
            setServices(servRes.data);
            setTechnicians(techRes.data || []);
        } catch (e) {
            console.error('Error loading work orders:', e);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenCreate = () => {
        setEditingOrder(null);
        setErrorMsg(null);
        setOrderForm({
            serviceId: services.length > 0 ? services[0].id : undefined,
            tipo: 'PREVENTIVO',
            estado: 'PENDIENTE',
            descripcion: '',
            fechaProgramada: '',
            tecnicoId: undefined
        });
        setShowCreateModal(true);
    };

    const handleOpenEdit = (wo: WorkOrderDto) => {
        if (wo.estado === 'COMPLETADA') return;
        setEditingOrder(wo);
        setErrorMsg(null);
        setOrderForm({
            serviceId: wo.serviceId,
            tipo: wo.tipo,
            estado: wo.estado,
            descripcion: wo.descripcion || '',
            fechaProgramada: wo.fechaProgramada ? wo.fechaProgramada.split('T')[0] : '',
            tecnicoId: wo.tecnicoId
        });
        setShowCreateModal(true);
    };

    const handleDeleteOrder = async (wo: WorkOrderDto, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!wo.id) return;
        if (!window.confirm(`¿Confirmás eliminar permanentemente la orden ${wo.numeroOt || `#${wo.id}`}?`)) return;
        try {
            await crmApi.deleteWorkOrder(wo.id);
            loadData();
        } catch (err) {
            console.error('Error deleting work order:', err);
            alert('No se pudo eliminar la orden de trabajo.');
        }
    };

    const handleSaveOrder = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!orderForm.serviceId || !orderForm.descripcion) return;
        setErrorMsg(null);

        const fechaIso = orderForm.fechaProgramada
            ? (orderForm.fechaProgramada.includes('T') ? orderForm.fechaProgramada : `${orderForm.fechaProgramada}T09:00:00`)
            : undefined;

        const payload: Partial<WorkOrderDto> = {
            ...orderForm,
            fechaProgramada: fechaIso,
            tecnicoId: orderForm.tecnicoId || undefined
        };

        try {
            if (editingOrder && editingOrder.id) {
                await crmApi.updateWorkOrder(editingOrder.id, payload);
            } else {
                await crmApi.createWorkOrder(payload as WorkOrderDto);
            }
            setShowCreateModal(false);
            setEditingOrder(null);
            loadData();
        } catch (err: any) {
            console.error('Error saving work order:', err);
            setErrorMsg(err.response?.data?.message || err.message || 'Error al guardar la orden de trabajo.');
        }
    };

    const handleStatusTransition = async (id: number, nextStatus: 'EN_CURSO' | 'ASIGNADA') => {
        try {
            await crmApi.updateWorkOrderStatus(id, nextStatus);
            loadData();
        } catch (err: any) {
            console.error('Error transitioning order status:', err);
            alert(err.response?.data?.message || 'No se pudo cambiar el estado de la orden.');
        }
    };

    const columns = [
        { id: 'PENDIENTE', label: 'Pendientes', headerColor: 'border-slate-400' },
        { id: 'ASIGNADA', label: 'Asignadas', headerColor: 'border-amber-500' },
        { id: 'EN_CURSO', label: 'En Curso', headerColor: 'border-amber-600' },
        { id: 'COMPLETADA', label: 'Completadas', headerColor: 'border-emerald-500' },
    ];

    return (
        <div className="space-y-5 animate-fade-in">
            {/* Header Industrial */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-300 dark:border-[#333639]">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-6 bg-amber-500 inline-block"></span>
                        <h1 className="text-xl sm:text-2xl font-heading font-black tracking-tight text-slate-800 dark:text-slate-100 uppercase">
                            Órdenes de Trabajo (Work Orders)
                        </h1>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 pl-4.5">
                        Flujo operativo de campo, servicios electromecánicos y reportes técnicos certificados.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <button
                        onClick={() => navigate('/planner')}
                        className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#141517] dark:hover:bg-[#25282c] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-[#333639] rounded-none font-heading font-bold text-xs uppercase tracking-wider transition-colors"
                    >
                        <Calendar className="w-3.5 h-3.5 text-amber-500" />
                        <span>Planificador Semanal</span>
                    </button>

                    <div className="flex items-center bg-slate-200 dark:bg-[#141517] p-0.5 rounded-none border border-slate-300 dark:border-[#333639] text-xs">
                        <button
                            onClick={() => setViewMode('KANBAN')}
                            className={`flex items-center gap-1.5 px-3 py-1 font-heading font-bold uppercase text-[10px] tracking-wider rounded-none transition-all ${
                                viewMode === 'KANBAN'
                                    ? 'bg-amber-600 text-white'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Kanban className="w-3.5 h-3.5" />
                            <span>Kanban</span>
                        </button>
                        <button
                            onClick={() => setViewMode('TABLE')}
                            className={`flex items-center gap-1.5 px-3 py-1 font-heading font-bold uppercase text-[10px] tracking-wider rounded-none transition-all ${
                                viewMode === 'TABLE'
                                    ? 'bg-amber-600 text-white'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <TableIcon className="w-3.5 h-3.5" />
                            <span>Tabla</span>
                        </button>
                    </div>

                    <button
                        onClick={handleOpenCreate}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-none font-heading font-bold text-xs uppercase tracking-wider transition-colors shadow-xs"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nueva OT</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="py-16 text-center text-xs font-mono text-slate-400 uppercase tracking-widest">Cargando órdenes de trabajo...</div>
            ) : viewMode === 'KANBAN' ? (
                /* Kanban View */
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {columns.map((col) => {
                        const colOrders = orders.filter(o => o.estado === col.id);
                        return (
                            <div key={col.id} className="bg-white dark:bg-[#1e2022] p-3 rounded-none border border-slate-300 dark:border-[#333639] flex flex-col min-h-[550px] shadow-xs">
                                <div className={`flex items-center justify-between pb-2 mb-3 border-b-2 ${col.headerColor}`}>
                                    <h3 className="font-heading font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider">
                                        {col.label}
                                    </h3>
                                    <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-[#141517] text-slate-700 dark:text-slate-300 rounded-none font-mono font-bold text-[10px] border border-slate-300 dark:border-[#333639]">
                                        {colOrders.length}
                                    </span>
                                </div>

                                <div className="space-y-2.5 flex-1 overflow-y-auto">
                                    {colOrders.map((wo) => (
                                        <div
                                            key={wo.id}
                                            className="bg-slate-50 dark:bg-[#141517] p-3 rounded-none border border-slate-200 dark:border-[#333639] space-y-2 hover:border-amber-500 dark:hover:border-amber-500 transition-colors shadow-xs"
                                        >
                                            <div className="flex items-start justify-between">
                                                <span className="font-mono text-[10px] font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded-none border border-amber-500/30">
                                                    {wo.numeroOt}
                                                </span>
                                                <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-slate-200 dark:bg-[#282a2d] rounded-none text-slate-600 dark:text-slate-400">
                                                    {wo.tipo}
                                                </span>
                                            </div>

                                            <div>
                                                <h4 className="font-heading font-bold text-slate-900 dark:text-slate-100 text-xs leading-snug">
                                                    {wo.serviceNombre}
                                                </h4>
                                                <p className="text-[11px] text-slate-400 font-medium mt-0.5">{wo.clientRazonSocial}</p>
                                            </div>

                                            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                                {wo.descripcion}
                                            </p>

                                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                                <span className="inline-flex items-center gap-1">
                                                    <Calendar className="w-3 h-3 text-amber-500" />
                                                    {wo.fechaProgramada ? wo.fechaProgramada.split('T')[0] : 'Sin fecha'}
                                                </span>
                                                <span className={`inline-flex items-center gap-1 ${!wo.tecnicoId ? 'text-rose-500 font-bold' : ''}`}>
                                                    <User className="w-3 h-3" />
                                                    {wo.tecnicoNombre || 'Sin técnico'}
                                                </span>
                                            </div>

                                            <div className="pt-2 border-t border-slate-200 dark:border-[#333639] flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        onClick={() => navigate(`/work-orders/${wo.id}/report`)}
                                                        className="text-xs font-heading font-bold text-amber-500 hover:text-amber-400 flex items-center gap-1 uppercase tracking-wider"
                                                    >
                                                        <span>{wo.estado === 'COMPLETADA' ? 'Ver Reporte' : wo.estado === 'EN_CURSO' ? 'Reporte' : 'Ficha'}</span>
                                                        <ArrowUpRight className="w-3 h-3" />
                                                    </button>
                                                    {wo.estado !== 'COMPLETADA' && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleOpenEdit(wo); }}
                                                            className="p-1 text-slate-400 hover:text-amber-500 rounded-none transition-colors"
                                                            title="Editar Orden de Trabajo"
                                                        >
                                                            <Edit3 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={(e) => handleDeleteOrder(wo, e)}
                                                        className="p-1 text-slate-400 hover:text-rose-500 rounded-none transition-colors"
                                                        title="Eliminar Orden de Trabajo"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>

                                                {wo.estado === 'ASIGNADA' && Boolean(wo.fechaProgramada) && Boolean(wo.tecnicoId) && (
                                                    <button
                                                        onClick={() => handleStatusTransition(wo.id!, 'EN_CURSO')}
                                                        className="px-2 py-0.5 bg-amber-500/10 text-amber-500 font-mono font-bold text-[10px] rounded-none flex items-center gap-1 border border-amber-500/30 hover:bg-amber-500/20"
                                                    >
                                                        <Play className="w-2.5 h-2.5" />
                                                        <span>Iniciar</span>
                                                    </button>
                                                )}

                                                {wo.estado === 'EN_CURSO' && (
                                                    <button
                                                        onClick={() => navigate(`/work-orders/${wo.id}/report`)}
                                                        className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 font-mono font-bold text-[10px] rounded-none flex items-center gap-1 border border-emerald-500/30 hover:bg-emerald-500/20"
                                                    >
                                                        <Check className="w-2.5 h-2.5" />
                                                        <span>Cerrar OT</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                    {colOrders.length === 0 && (
                                        <div className="py-12 text-center text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                                            Sin órdenes activas
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                /* Table View */
                <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none overflow-x-auto shadow-xs">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#f1f3f5] dark:bg-[#141517] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-heading font-bold border-b border-slate-300 dark:border-[#333639] tracking-wider">
                            <tr>
                                <th className="px-5 py-3">N° Orden</th>
                                <th className="px-5 py-3">Sede / Cliente</th>
                                <th className="px-5 py-3">Tipo</th>
                                <th className="px-5 py-3">Técnico</th>
                                <th className="px-5 py-3 text-center">Estado</th>
                                <th className="px-5 py-3">Programada</th>
                                <th className="px-5 py-3 text-right">Acción</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-[#333639]">
                            {orders.map((wo) => {
                                const canStart = wo.estado === 'ASIGNADA' && Boolean(wo.fechaProgramada) && Boolean(wo.tecnicoId);
                                return (
                                    <tr key={wo.id} className="hover:bg-slate-100 dark:hover:bg-[#282a2d] transition-colors">
                                        <td className="px-5 py-3.5 font-mono font-bold text-amber-500">
                                            {wo.numeroOt}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">{wo.serviceNombre}</div>
                                            <div className="text-[11px] text-slate-400">{wo.clientRazonSocial}</div>
                                        </td>
                                        <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                                            {wo.tipo}
                                        </td>
                                        <td className="px-5 py-3.5 font-mono text-xs">
                                            {wo.tecnicoNombre ? (
                                                <span className="text-slate-700 dark:text-slate-200">{wo.tecnicoNombre}</span>
                                            ) : (
                                                <span className="text-rose-500 font-bold">Sin asignar</span>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5 text-center">
                                            <span className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded-none border ${
                                                wo.estado === 'COMPLETADA'
                                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                                    : wo.estado === 'EN_CURSO'
                                                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                                        : wo.estado === 'CANCELADA'
                                                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                                            : 'bg-slate-100 dark:bg-[#141517] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-[#333639]'
                                            }`}>
                                                {wo.estado}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-slate-500 font-mono text-xs">
                                            {wo.fechaProgramada ? wo.fechaProgramada.split('T')[0] : 'Sin fecha'}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {wo.estado !== 'COMPLETADA' && (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleOpenEdit(wo); }}
                                                        className="p-1 hover:bg-slate-200 dark:hover:bg-[#282a2d] text-slate-400 hover:text-amber-500 rounded-none transition-colors"
                                                        title="Editar OT"
                                                    >
                                                        <Edit3 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={(e) => handleDeleteOrder(wo, e)}
                                                    className="p-1 hover:bg-slate-200 dark:hover:bg-[#282a2d] text-slate-400 hover:text-rose-500 rounded-none transition-colors"
                                                    title="Eliminar OT"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                                {canStart && (
                                                    <button
                                                        onClick={() => handleStatusTransition(wo.id!, 'EN_CURSO')}
                                                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white text-xs font-heading font-bold rounded-none uppercase tracking-wider transition-colors flex items-center gap-1"
                                                    >
                                                        <Play className="w-3 h-3" />
                                                        <span>Iniciar</span>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => navigate(`/work-orders/${wo.id}/report`)}
                                                    className={`px-3 py-1 text-white text-xs font-heading font-bold rounded-none uppercase tracking-wider transition-colors ${
                                                        wo.estado === 'EN_CURSO'
                                                            ? 'bg-emerald-600 hover:bg-emerald-500'
                                                            : 'bg-slate-600 hover:bg-slate-500'
                                                    }`}
                                                >
                                                    {wo.estado === 'EN_CURSO' ? 'Cerrar OT' : wo.estado === 'COMPLETADA' ? 'Ver Reporte' : 'Ver Ficha'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal Crear / Editar OT */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none max-w-lg w-full p-5 shadow-2xl">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#333639]">
                            <div>
                                <h3 className="text-sm font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                                    {editingOrder ? `Editar Orden de Trabajo (${editingOrder.numeroOt})` : 'Nueva Orden de Trabajo'}
                                </h3>
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                    {editingOrder ? 'Actualice los datos operativos o reasigne técnico.' : 'Si carga fecha sin técnico aparecerá en el calendario como PENDIENTE hasta asignar técnico.'}
                                </p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveOrder} className="mt-4 space-y-3">
                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Sede / Servicio *</label>
                                <select
                                    required
                                    value={orderForm.serviceId || ''}
                                    onChange={(e) => setOrderForm({ ...orderForm, serviceId: parseInt(e.target.value) })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                >
                                    <option value="">Seleccione una sede...</option>
                                    {services.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {s.clientRazonSocial} — {s.nombre}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Tipo de Tarea *</label>
                                    <select
                                        value={orderForm.tipo}
                                        onChange={(e) => setOrderForm({ ...orderForm, tipo: e.target.value as any })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    >
                                        <option value="PREVENTIVO">Mantenimiento Preventivo</option>
                                        <option value="CORRECTIVO">Reparación Correctiva</option>
                                        <option value="SERVICE_MAYOR">Service Mayor (Overhaul)</option>
                                        <option value="INSPECCION">Inspección de Rutina</option>
                                    </select>
                                </div>

                                {editingOrder && (
                                    <div>
                                        <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Estado Resultante</label>
                                        <div className="flex items-center justify-between gap-2 p-2.5 border border-slate-300 dark:border-[#333639] bg-slate-50 dark:bg-[#141517] text-xs font-mono">
                                            <span className="font-bold text-amber-500">
                                                {orderForm.estado === 'CANCELADA'
                                                    ? 'CANCELADA'
                                                    : editingOrder.estado === 'EN_CURSO'
                                                        ? 'EN_CURSO'
                                                        : (orderForm.fechaProgramada && orderForm.tecnicoId) ? 'ASIGNADA' : 'PENDIENTE'}
                                            </span>
                                            {editingOrder.estado !== 'EN_CURSO' && (
                                                <label className="flex items-center gap-1 text-[10px] text-rose-500 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={orderForm.estado === 'CANCELADA'}
                                                        onChange={(e) => setOrderForm({
                                                            ...orderForm,
                                                            estado: e.target.checked ? 'CANCELADA' : ((orderForm.fechaProgramada && orderForm.tecnicoId) ? 'ASIGNADA' : 'PENDIENTE')
                                                        })}
                                                    />
                                                    <span>Cancelar OT</span>
                                                </label>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Fecha Programada {editingOrder?.estado === 'EN_CURSO' ? '(Bloqueada en curso)' : ''}
                                    </label>
                                    <input
                                        type="date"
                                        disabled={editingOrder?.estado === 'EN_CURSO'}
                                        value={orderForm.fechaProgramada || ''}
                                        onChange={(e) => setOrderForm({ ...orderForm, fechaProgramada: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono disabled:opacity-60"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Técnico Asignado {editingOrder?.estado === 'EN_CURSO' ? '*' : ''}
                                    </label>
                                    <select
                                        required={editingOrder?.estado === 'EN_CURSO'}
                                        value={orderForm.tecnicoId || ''}
                                        onChange={(e) => setOrderForm({ ...orderForm, tecnicoId: e.target.value ? parseInt(e.target.value) : undefined })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    >
                                        {editingOrder?.estado !== 'EN_CURSO' && <option value="">Sin asignar (Pendiente)</option>}
                                        {technicians.map(t => (
                                            <option key={t.id} value={t.id}>
                                                {t.nombre} {t.apellido} ({t.rol || t.role})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Descripción de la Tarea *</label>
                                <textarea
                                    required
                                    rows={3}
                                    placeholder="Detalle los trabajos electromecánicos a ejecutar..."
                                    value={orderForm.descripcion}
                                    onChange={(e) => setOrderForm({ ...orderForm, descripcion: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-sans"
                                />
                            </div>

                            {errorMsg && (
                                <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{errorMsg}</span>
                                </div>
                            )}

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#333639]">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-1.5 text-xs font-heading font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-none shadow-xs uppercase tracking-wider transition-colors"
                                >
                                    {editingOrder ? 'Guardar Cambios' : 'Emitir Orden'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
