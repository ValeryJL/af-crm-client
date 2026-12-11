import React, { useState, useEffect } from 'react';
import { crmApi } from '../api/crm';
import type { WorkOrderDto, ServiceDto, EquipmentDto } from '../api/crm';
import { 
    Calendar, ChevronLeft, ChevronRight, Plus, Clock, User, 
    Wrench, AlertTriangle, CheckCircle2, MoreVertical, X, 
    ArrowRight, Sparkles, Filter, HardHat, FileText, Check, AlertCircle, RefreshCw,
    Play, Eye, ExternalLink, Move
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface SuggestionItem {
    id: string;
    serviceId: number;
    equipmentId?: number;
    equipmentNombre?: string;
    serviceNombre: string;
    clientRazonSocial: string;
    motivo: string;
    tipo: 'PREVENTIVO' | 'SERVICE_MAYOR';
    severidad: 'ALTA' | 'MEDIA';
}

interface TechnicianUser {
    id: number;
    nombre: string;
    apellido: string;
    email: string;
    role: string;
}

export function WeeklyPlanner() {
    const [currentDate, setCurrentDate] = useState<Date>(new Date());
    const [workOrders, setWorkOrders] = useState<WorkOrderDto[]>([]);
    const [services, setServices] = useState<ServiceDto[]>([]);
    const [equipments, setEquipments] = useState<EquipmentDto[]>([]);
    const [technicians, setTechnicians] = useState<TechnicianUser[]>([]);
    const [loading, setLoading] = useState(true);

    // Left Pool Tab: 'PENDING' | 'SUGGESTIONS'
    const [poolTab, setPoolTab] = useState<'PENDING' | 'SUGGESTIONS'>('PENDING');

    // Drag and Drop active states
    const [dragOverDay, setDragOverDay] = useState<string | null>(null);
    const [dragOverPool, setDragOverPool] = useState<boolean>(false);

    // Selected order for detailed modal / slide-over
    const [selectedOrder, setSelectedOrder] = useState<WorkOrderDto | null>(null);

    // Modals
    const [assignModal, setAssignModal] = useState<{
        open: boolean;
        order?: WorkOrderDto;
        suggestion?: SuggestionItem;
        targetDate?: string;
        tecnicoId?: number;
    }>({ open: false });

    const [quickCreateModal, setQuickCreateModal] = useState<{
        open: boolean;
        targetDate?: string;
    }>({ open: false });

    const [quickOrderForm, setQuickOrderForm] = useState({
        serviceId: undefined as number | undefined,
        tipo: 'PREVENTIVO' as WorkOrderDto['tipo'],
        descripcion: '',
        tecnicoId: undefined as number | undefined,
    });

    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [woRes, servRes, eqRes, usersRes] = await Promise.all([
                crmApi.getWorkOrders(),
                crmApi.getServices(),
                crmApi.getEquipments(),
                crmApi.getUsers().catch(() => ({ data: [] }))
            ]);
            setWorkOrders(woRes.data);
            setServices(servRes.data);
            setEquipments(eqRes.data);
            setTechnicians(usersRes.data || []);
            if (servRes.data.length > 0 && !quickOrderForm.serviceId) {
                setQuickOrderForm(prev => ({ ...prev, serviceId: servRes.data[0].id }));
            }
        } catch (e) {
            console.error('Error loading planner data:', e);
        } finally {
            setLoading(false);
        }
    };

    // Calculate Week Days (Monday to Sunday)
    const getWeekDays = (base: Date) => {
        const d = new Date(base);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));

        const days = [];
        const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
        const todayStr = new Date().toISOString().split('T')[0];

        for (let i = 0; i < 7; i++) {
            const current = new Date(monday);
            current.setDate(monday.getDate() + i);
            const iso = current.toISOString().split('T')[0];
            days.push({
                iso,
                name: dayNames[i],
                dayNumber: current.getDate(),
                monthName: current.toLocaleDateString('es-AR', { month: 'short' }),
                isToday: iso === todayStr,
                dateObj: current,
            });
        }
        return days;
    };

    const weekDays = getWeekDays(currentDate);
    const weekStartStr = weekDays[0].dayNumber + ' ' + weekDays[0].monthName;
    const weekEndStr = weekDays[6].dayNumber + ' ' + weekDays[6].monthName + ' ' + weekDays[6].dateObj.getFullYear();

    const handlePrevWeek = () => {
        const d = new Date(currentDate);
        d.setDate(d.getDate() - 7);
        setCurrentDate(d);
    };

    const handleNextWeek = () => {
        const d = new Date(currentDate);
        d.setDate(d.getDate() + 7);
        setCurrentDate(d);
    };

    const handleToday = () => {
        setCurrentDate(new Date());
    };

    // Work Orders unassigned or without scheduled date
    const unscheduledOrders = workOrders.filter(wo => !wo.fechaProgramada);

    // Helper: compute current period [start, end] for a calendar frequency
    const getPeriodBounds = (freq?: string): { start: Date; end: Date } | null => {
        if (!freq || freq === 'NINGUNA' || freq === 'A_DEMANDA') return null;
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        switch (freq) {
            case 'SEMANAL': {
                const day = now.getDay();
                const diffToMon = now.getDate() - day + (day === 0 ? -6 : 1);
                const start = new Date(year, month, diffToMon, 0, 0, 0, 0);
                const end = new Date(start);
                end.setDate(start.getDate() + 6);
                end.setHours(23, 59, 59, 999);
                return { start, end };
            }
            case 'QUINCENAL': {
                const inFirstHalf = now.getDate() <= 15;
                const start = new Date(year, month, inFirstHalf ? 1 : 16, 0, 0, 0, 0);
                const end = inFirstHalf
                    ? new Date(year, month, 15, 23, 59, 59, 999)
                    : new Date(year, month + 1, 0, 23, 59, 59, 999);
                return { start, end };
            }
            case 'MENSUAL':
                return {
                    start: new Date(year, month, 1, 0, 0, 0, 0),
                    end: new Date(year, month + 1, 0, 23, 59, 59, 999)
                };
            case 'BIMESTRAL': {
                const startMonth = Math.floor(month / 2) * 2;
                return {
                    start: new Date(year, startMonth, 1, 0, 0, 0, 0),
                    end: new Date(year, startMonth + 2, 0, 23, 59, 59, 999)
                };
            }
            case 'TRIMESTRAL': {
                const startMonth = Math.floor(month / 3) * 3;
                return {
                    start: new Date(year, startMonth, 1, 0, 0, 0, 0),
                    end: new Date(year, startMonth + 3, 0, 23, 59, 59, 999)
                };
            }
            case 'SEMESTRAL': {
                const startMonth = month < 6 ? 0 : 6;
                return {
                    start: new Date(year, startMonth, 1, 0, 0, 0, 0),
                    end: new Date(year, startMonth + 6, 0, 23, 59, 59, 999)
                };
            }
            case 'ANUAL':
                return {
                    start: new Date(year, 0, 1, 0, 0, 0, 0),
                    end: new Date(year, 11, 31, 23, 59, 59, 999)
                };
            default:
                return {
                    start: new Date(year, month, 1, 0, 0, 0, 0),
                    end: new Date(year, month + 1, 0, 23, 59, 59, 999)
                };
        }
    };

    const isDateInRange = (isoDate: string | undefined, bounds: { start: Date; end: Date }): boolean => {
        if (!isoDate) return false;
        const parsed = new Date(isoDate.includes('T') ? isoDate : `${isoDate}T12:00:00`);
        if (isNaN(parsed.getTime())) return false;
        return parsed >= bounds.start && parsed <= bounds.end;
    };

    // Check if service already has a visit completed OR an open/scheduled WO in the current period
    const isServiceCoveredInCurrentPeriod = (service: ServiceDto | undefined, freq?: string): boolean => {
        if (!service?.id) return false;
        const effectiveFreq = freq || service.frecuenciaVisita;
        const bounds = getPeriodBounds(effectiveFreq);
        if (!bounds) return true;

        // 1. Already visited during this period
        if (isDateInRange(service.fechaUltimaVisita, bounds)) {
            return true;
        }

        // 2. Already has a non-cancelled Work Order in this period (completed, in-progress, scheduled or pending)
        const serviceWos = workOrders.filter(wo => wo.serviceId === service.id && wo.estado !== 'CANCELADA');
        for (const wo of serviceWos) {
            if (wo.estado === 'PENDIENTE' || wo.estado === 'ASIGNADA' || wo.estado === 'EN_CURSO') {
                return true;
            }
            if (wo.estado === 'COMPLETADA') {
                const refDate = wo.fechaFinalizacion || wo.fechaProgramada || wo.fechaInicioReal;
                if (isDateInRange(refDate, bounds)) {
                    return true;
                }
            }
        }
        return false;
    };

    // Generate Automatic Maintenance Suggestions ONLY for services NOT done/scheduled in the current period
    const generateSuggestions = (): SuggestionItem[] => {
        const suggestions: SuggestionItem[] = [];
        const suggestedServiceIds = new Set<number>();

        // 1. Prioritize Services with contractual calendar frequency not covered in current period
        for (const s of services) {
            if (!s.id || s.activo === false) continue;
            if (!s.frecuenciaVisita || s.frecuenciaVisita === 'A_DEMANDA') continue;

            if (isServiceCoveredInCurrentPeriod(s, s.frecuenciaVisita)) {
                continue;
            }

            suggestedServiceIds.add(s.id);
            const isOverdue = s.slaStatus === 'OVERDUE';
            suggestions.push({
                id: `srv-${s.id}`,
                serviceId: s.id,
                serviceNombre: s.nombre,
                clientRazonSocial: s.clientRazonSocial || 'Cliente',
                motivo: isOverdue
                    ? `Visita ${s.frecuenciaVisita} vencida (no realizada en el período)`
                    : `Pendiente del período (${s.frecuenciaVisita})`,
                tipo: 'PREVENTIVO',
                severidad: isOverdue ? 'ALTA' : 'MEDIA'
            });
        }

        // 2. Equipments with calendar periodicity on services not yet covered/suggested
        for (const eq of equipments) {
            if (eq.activo === false) continue;
            const parentService = services.find(s => s.id === eq.serviceId);

            if (
                eq.periodicidadRegular &&
                eq.periodicidadRegular !== 'NINGUNA' &&
                eq.periodicidadRegular !== 'A_DEMANDA' &&
                eq.periodicidadRegular !== 'HORAS' &&
                !suggestedServiceIds.has(eq.serviceId) &&
                !isServiceCoveredInCurrentPeriod(parentService, eq.periodicidadRegular)
            ) {
                suggestedServiceIds.add(eq.serviceId);
                suggestions.push({
                    id: `eq-reg-${eq.id}`,
                    serviceId: eq.serviceId,
                    equipmentId: eq.id,
                    equipmentNombre: eq.nombre,
                    serviceNombre: eq.serviceNombre || 'Sede',
                    clientRazonSocial: eq.clientRazonSocial || 'Cliente',
                    motivo: `Preventivo ${eq.periodicidadRegular} pendiente en el período`,
                    tipo: 'PREVENTIVO',
                    severidad: 'MEDIA'
                });
            }
        }

        return suggestions;
    };

    const suggestions = generateSuggestions();

    // Quick Status Update
    const handleStatusTransition = async (orderId: number, newStatus: string) => {
        try {
            await crmApi.updateWorkOrderStatus(orderId, newStatus);
            if (selectedOrder && selectedOrder.id === orderId) {
                setSelectedOrder(prev => prev ? { ...prev, estado: newStatus as any } : null);
            }
            loadData();
        } catch (e) {
            console.error('Error transitioning order status:', e);
        }
    };

    // Confirm Schedule / Create from Modal
    const handleConfirmAssign = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        if (!assignModal.targetDate) {
            setErrorMsg('Por favor selecciona una fecha');
            return;
        }

        try {
            setSaving(true);
            const targetDateTime = `${assignModal.targetDate}T09:00:00`;

            if (assignModal.order) {
                await crmApi.scheduleWorkOrder(
                    assignModal.order.id!,
                    targetDateTime,
                    assignModal.tecnicoId
                );
                await crmApi.updateWorkOrderStatus(assignModal.order.id!, 'ASIGNADA');
            } else if (assignModal.suggestion) {
                const sug = assignModal.suggestion;
                await crmApi.createWorkOrder({
                    serviceId: sug.serviceId,
                    tipo: sug.tipo,
                    estado: 'ASIGNADA',
                    fechaProgramada: targetDateTime,
                    tecnicoId: assignModal.tecnicoId,
                    descripcion: `[Generado Automáticamente] ${sug.motivo}${sug.equipmentNombre ? ` — Equipo: ${sug.equipmentNombre}` : ''}`
                } as WorkOrderDto);
            }

            setAssignModal({ open: false });
            loadData();
        } catch (e: any) {
            console.error('Error scheduling work order:', e);
            setErrorMsg(e.response?.data?.message || e.message || 'Error al programar orden');
        } finally {
            setSaving(false);
        }
    };

    // Quick create work order
    const handleQuickCreateOrder = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickOrderForm.serviceId || !quickOrderForm.descripcion) return;
        setErrorMsg(null);

        try {
            setSaving(true);
            const fecha = quickCreateModal.targetDate ? `${quickCreateModal.targetDate}T09:00:00` : undefined;
            await crmApi.createWorkOrder({
                serviceId: quickOrderForm.serviceId,
                tipo: quickOrderForm.tipo,
                estado: fecha ? 'ASIGNADA' : 'PENDIENTE',
                fechaProgramada: fecha,
                tecnicoId: quickOrderForm.tecnicoId,
                descripcion: quickOrderForm.descripcion
            } as WorkOrderDto);

            setQuickCreateModal({ open: false });
            setQuickOrderForm({
                serviceId: services[0]?.id,
                tipo: 'PREVENTIVO',
                descripcion: '',
                tecnicoId: undefined
            });
            loadData();
        } catch (e: any) {
            console.error('Error creating work order:', e);
            setErrorMsg(e.response?.data?.message || e.message || 'Error al crear la orden');
        } finally {
            setSaving(false);
        }
    };

    // Unschedule work order (back to pool)
    const handleUnschedule = async (orderId: number) => {
        try {
            await crmApi.updateWorkOrder(orderId, {
                fechaProgramada: undefined,
                estado: 'PENDIENTE'
            });
            if (selectedOrder && selectedOrder.id === orderId) {
                setSelectedOrder(null);
            }
            loadData();
        } catch (e) {
            console.error('Error unscheduling order:', e);
        }
    };

    // Native Drag and Drop Handlers
    const handleDragStart = (e: React.DragEvent, itemType: 'ORDER' | 'SUGGESTION', data: any) => {
        e.dataTransfer.setData('text/plain', JSON.stringify({ itemType, data }));
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDropOnDay = async (targetDayIso: string, e: React.DragEvent) => {
        e.preventDefault();
        setDragOverDay(null);
        try {
            const raw = e.dataTransfer.getData('text/plain');
            if (!raw) return;
            const payload = JSON.parse(raw);
            const targetDateTime = `${targetDayIso}T09:00:00`;

            if (payload.itemType === 'ORDER') {
                const orderId = payload.data.id;
                await crmApi.scheduleWorkOrder(orderId, targetDateTime);
                await crmApi.updateWorkOrderStatus(orderId, 'ASIGNADA');
                loadData();
            } else if (payload.itemType === 'SUGGESTION') {
                const sug: SuggestionItem = payload.data;
                await crmApi.createWorkOrder({
                    serviceId: sug.serviceId,
                    tipo: sug.tipo,
                    estado: 'ASIGNADA',
                    fechaProgramada: targetDateTime,
                    descripcion: `[Generado Automáticamente] ${sug.motivo}${sug.equipmentNombre ? ` — Equipo: ${sug.equipmentNombre}` : ''}`
                } as WorkOrderDto);
                loadData();
            }
        } catch (err) {
            console.error('Error handling drop on day:', err);
        }
    };

    const handleDropOnPool = async (e: React.DragEvent) => {
        e.preventDefault();
        setDragOverPool(false);
        try {
            const raw = e.dataTransfer.getData('text/plain');
            if (!raw) return;
            const payload = JSON.parse(raw);
            if (payload.itemType === 'ORDER' && payload.data.id) {
                await handleUnschedule(payload.data.id);
            }
        } catch (err) {
            console.error('Error handling drop on pool:', err);
        }
    };

    return (
        <div className="space-y-4 animate-fade-in">
            {/* Header Industrial y Navegación de Semana */}
            <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] p-4 rounded-none shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-6 bg-amber-500 inline-block"></span>
                        <h1 className="text-xl sm:text-2xl font-heading font-black tracking-tight text-slate-800 dark:text-slate-100 uppercase">
                            Planificador Semanal de Órdenes de Trabajo
                        </h1>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 pl-4.5">
                        Arrastra y suelta órdenes entre días, cambia estados en 1 clic y visualiza detalles técnicos.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Botones de navegación semanal */}
                    <div className="flex items-center bg-slate-100 dark:bg-[#141517] border border-slate-300 dark:border-[#333639] rounded-none">
                        <button
                            onClick={handlePrevWeek}
                            className="p-2 text-slate-600 dark:text-slate-300 hover:text-amber-500 hover:bg-slate-200 dark:hover:bg-[#25282c] transition-colors"
                            title="Semana anterior"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="px-3 py-1.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-100 uppercase">
                            {weekStartStr} — {weekEndStr}
                        </span>
                        <button
                            onClick={handleNextWeek}
                            className="p-2 text-slate-600 dark:text-slate-300 hover:text-amber-500 hover:bg-slate-200 dark:hover:bg-[#25282c] transition-colors"
                            title="Semana siguiente"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    <button
                        onClick={handleToday}
                        className="px-3 py-1.5 text-xs font-mono font-bold uppercase bg-slate-100 hover:bg-slate-200 dark:bg-[#141517] dark:hover:bg-[#25282c] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-[#333639] rounded-none transition-colors"
                    >
                        Hoy
                    </button>

                    <button
                        onClick={() => {
                            setErrorMsg(null);
                            setQuickCreateModal({ open: true });
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-none font-heading font-bold text-xs uppercase tracking-wider transition-colors shadow-xs"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ Nueva OT</span>
                    </button>
                </div>
            </div>

            {/* Layout Principal: Drawer Lateral de Pendientes + Grid Semanal */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Lateral: Bandeja de Pendientes y Sugerencias (3 columnas en desktop) */}
                <div 
                    onDragOver={(e) => { e.preventDefault(); setDragOverPool(true); }}
                    onDragLeave={() => setDragOverPool(false)}
                    onDrop={handleDropOnPool}
                    className={`lg:col-span-3 bg-white dark:bg-[#1e2022] border rounded-none shadow-xs flex flex-col h-[750px] transition-all ${
                        dragOverPool ? 'border-amber-500 bg-amber-500/5 ring-2 ring-amber-500/20' : 'border-slate-300 dark:border-[#333639]'
                    }`}
                >
                    {/* Header Bandeja */}
                    <div className="p-3 border-b border-slate-200 dark:border-[#333639]">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-mono font-bold uppercase text-slate-700 dark:text-slate-300 tracking-wider flex items-center gap-1.5">
                                <Move className="w-3 h-3 text-amber-500" />
                                <span>Bandeja Operativa</span>
                            </span>
                            <button
                                onClick={() => {
                                    setErrorMsg(null);
                                    setQuickCreateModal({ open: true });
                                }}
                                className="text-[10px] font-mono font-bold uppercase text-amber-500 hover:underline flex items-center gap-1"
                            >
                                <Plus className="w-3 h-3" />
                                <span>OT Sin Fecha</span>
                            </button>
                        </div>
                        {/* Selector de Tabs */}
                        <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-[#141517] p-1 border border-slate-200 dark:border-[#333639]">
                            <button
                                onClick={() => setPoolTab('PENDING')}
                                className={`text-[10px] font-heading font-bold uppercase py-1.5 transition-all text-center ${
                                    poolTab === 'PENDING'
                                        ? 'bg-amber-600 text-white shadow-xs'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                Sin Agendar ({unscheduledOrders.length})
                            </button>
                            <button
                                onClick={() => setPoolTab('SUGGESTIONS')}
                                className={`text-[10px] font-heading font-bold uppercase py-1.5 transition-all text-center flex items-center justify-center gap-1 ${
                                    poolTab === 'SUGGESTIONS'
                                        ? 'bg-amber-600 text-white shadow-xs'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <Sparkles className="w-3 h-3" />
                                <span>Sugerencias ({suggestions.length})</span>
                            </button>
                        </div>
                    </div>

                    {/* Contenido scrolleable de la Bandeja */}
                    <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                        {poolTab === 'PENDING' ? (
                            unscheduledOrders.length === 0 ? (
                                <div className="py-12 text-center text-xs text-slate-400">
                                    <CheckCircle2 className="w-8 h-8 text-emerald-500/50 mx-auto mb-2" />
                                    <p className="font-bold">No hay OTs pendientes</p>
                                    <p className="text-[11px] mt-1">Arrastra una orden aquí para desprogramarla.</p>
                                </div>
                            ) : (
                                unscheduledOrders.map((order) => (
                                    <div
                                        key={order.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, 'ORDER', order)}
                                        onClick={() => setSelectedOrder(order)}
                                        className="p-3 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] rounded-none hover:border-amber-500 cursor-grab active:cursor-grabbing transition-colors space-y-2 shadow-2xs"
                                    >
                                        <div className="flex items-start justify-between gap-1">
                                            <span className="font-mono text-[11px] font-bold text-amber-500">
                                                {order.numeroOt}
                                            </span>
                                            <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-slate-200 dark:bg-[#25282c] text-slate-700 dark:text-slate-300">
                                                {order.tipo}
                                            </span>
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                {order.serviceNombre || 'Sede sin nombre'}
                                            </div>
                                            <div className="text-[10px] text-slate-400 truncate">
                                                {order.clientRazonSocial}
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 font-sans">
                                            {order.descripcion}
                                        </p>
                                        <div className="pt-2 border-t border-slate-200 dark:border-[#333639] flex items-center justify-between">
                                            <span className="text-[10px] text-slate-400 font-mono">
                                                {order.tecnicoNombre || 'Sin técnico'}
                                            </span>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setErrorMsg(null);
                                                    setAssignModal({
                                                        open: true,
                                                        order,
                                                        targetDate: weekDays[0].iso,
                                                        tecnicoId: order.tecnicoId
                                                    });
                                                }}
                                                className="flex items-center gap-1 px-2 py-1 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-[10px] uppercase rounded-none transition-colors"
                                            >
                                                <span>Asignar</span>
                                                <ArrowRight className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )
                        ) : (
                            suggestions.length === 0 ? (
                                <div className="py-12 text-center text-xs text-slate-400">
                                    <p>No hay sugerencias preventivas pendientes.</p>
                                </div>
                            ) : (
                                suggestions.map((sug) => (
                                    <div
                                        key={sug.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, 'SUGGESTION', sug)}
                                        className="p-3 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] rounded-none hover:border-amber-500 cursor-grab active:cursor-grabbing transition-colors space-y-2 shadow-2xs"
                                    >
                                        <div className="flex items-start justify-between gap-1">
                                            <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/30">
                                                {sug.tipo}
                                            </span>
                                            {sug.severidad === 'ALTA' && (
                                                <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-rose-500/10 text-rose-500 border border-rose-500/30">
                                                    Prioritario
                                                </span>
                                            )}
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                {sug.equipmentNombre ? `${sug.equipmentNombre} (${sug.serviceNombre})` : sug.serviceNombre}
                                            </div>
                                            <div className="text-[10px] text-slate-400 truncate">
                                                {sug.clientRazonSocial}
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-slate-600 dark:text-slate-300 font-sans">
                                            {sug.motivo}
                                        </p>
                                        <div className="pt-2 border-t border-slate-200 dark:border-[#333639] flex items-center justify-end">
                                            <button
                                                onClick={() => {
                                                    setErrorMsg(null);
                                                    setAssignModal({
                                                        open: true,
                                                        suggestion: sug,
                                                        targetDate: weekDays[0].iso
                                                    });
                                                }}
                                                className="flex items-center gap-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-[10px] uppercase rounded-none transition-colors"
                                            >
                                                <span>+ Agendar</span>
                                                <ArrowRight className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )
                        )}
                    </div>
                </div>

                {/* Cuadrícula Semanal (9 columnas en desktop, 7 días con drag & drop) */}
                <div className="lg:col-span-9 bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none shadow-xs overflow-x-auto h-[750px] flex flex-col">
                    <div className="grid grid-cols-7 min-w-[950px] flex-1 divide-x divide-slate-200 dark:divide-[#333639]">
                        {weekDays.map((day) => {
                            const dayOrders = workOrders.filter(wo => {
                                if (!wo.fechaProgramada) return false;
                                return wo.fechaProgramada.startsWith(day.iso);
                            });

                            const isDropActive = dragOverDay === day.iso;

                            return (
                                <div
                                    key={day.iso}
                                    onDragOver={(e) => { e.preventDefault(); setDragOverDay(day.iso); }}
                                    onDragLeave={() => setDragOverDay(null)}
                                    onDrop={(e) => handleDropOnDay(day.iso, e)}
                                    className={`flex flex-col h-full transition-all ${
                                        isDropActive 
                                            ? 'bg-amber-500/15 ring-2 ring-inset ring-amber-500' 
                                            : day.isToday ? 'bg-amber-500/5' : 'bg-white dark:bg-[#1e2022]'
                                    }`}
                                >
                                    {/* Cabecera del Día */}
                                    <div className={`p-2.5 border-b border-slate-200 dark:border-[#333639] flex items-center justify-between ${
                                        day.isToday ? 'border-b-2 border-b-amber-500 bg-amber-500/10' : ''
                                    }`}>
                                        <div>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`text-xs font-heading font-black uppercase ${
                                                    day.isToday ? 'text-amber-500' : 'text-slate-800 dark:text-slate-100'
                                                }`}>
                                                    {day.name}
                                                </span>
                                                {day.isToday && (
                                                    <span className="text-[9px] font-mono font-bold bg-amber-500 text-white px-1 py-0.2">
                                                        HOY
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-[10px] font-mono text-slate-400">
                                                {day.dayNumber} {day.monthName} ({dayOrders.length})
                                            </span>
                                        </div>
                                        <button
                                            onClick={() => {
                                                setErrorMsg(null);
                                                setQuickCreateModal({ open: true, targetDate: day.iso });
                                            }}
                                            className="p-1 text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-[#141517] transition-colors"
                                            title={`Agregar OT en ${day.name}`}
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {/* Lista de OTs en este día */}
                                    <div className="flex-1 p-2 space-y-2 overflow-y-auto">
                                        {dayOrders.length === 0 ? (
                                            <div className="h-24 flex items-center justify-center border border-dashed border-slate-200 dark:border-[#333639] text-[10px] font-mono text-slate-400 text-center p-2">
                                                Arrastra una OT aquí
                                            </div>
                                        ) : (
                                            dayOrders.map((order) => {
                                                const isCompleted = order.estado === 'COMPLETADA';
                                                const isInProgress = order.estado === 'EN_CURSO';

                                                return (
                                                    <div
                                                        key={order.id}
                                                        draggable
                                                        onDragStart={(e) => handleDragStart(e, 'ORDER', order)}
                                                        onClick={() => setSelectedOrder(order)}
                                                        className={`p-2.5 rounded-none border cursor-pointer hover:shadow-md transition-all space-y-1.5 ${
                                                            isCompleted
                                                                ? 'bg-emerald-500/5 border-emerald-500/30'
                                                                : isInProgress
                                                                    ? 'bg-amber-500/10 border-amber-500/50 ring-1 ring-amber-500/30'
                                                                    : 'bg-slate-50 dark:bg-[#141517] border-slate-200 dark:border-[#333639] hover:border-amber-500'
                                                        }`}
                                                    >
                                                        <div className="flex items-start justify-between gap-1">
                                                            <span className="font-mono text-[10px] font-bold text-amber-500 truncate">
                                                                {order.numeroOt}
                                                            </span>
                                                            <span className={`text-[8px] font-mono font-bold uppercase px-1 py-0.2 ${
                                                                isCompleted
                                                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                                                    : isInProgress
                                                                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                                                        : 'bg-slate-200 dark:bg-[#25282c] text-slate-600 dark:text-slate-300'
                                                            }`}>
                                                                {order.estado}
                                                            </span>
                                                        </div>

                                                        <div>
                                                            <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                {order.serviceNombre || 'Sede'}
                                                            </div>
                                                            <div className="text-[10px] text-slate-400 truncate">
                                                                {order.clientRazonSocial}
                                                            </div>
                                                        </div>

                                                        <p className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2">
                                                            {order.descripcion}
                                                        </p>

                                                        {/* Técnico y Botón Rápido de Estado */}
                                                        <div className="pt-1.5 border-t border-slate-200 dark:border-[#333639] flex items-center justify-between text-[10px]">
                                                            <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-mono truncate max-w-[100px]">
                                                                <User className="w-3 h-3 text-amber-500 shrink-0" />
                                                                <span className="truncate">{order.tecnicoNombre || 'Sin técnico'}</span>
                                                            </div>
                                                            
                                                            <div className="flex items-center gap-1 shrink-0">
                                                                {order.estado !== 'COMPLETADA' && order.estado !== 'EN_CURSO' && (
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleStatusTransition(order.id!, 'EN_CURSO');
                                                                        }}
                                                                        className="flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-[9px] uppercase transition-colors"
                                                                        title="Iniciar OT (Poner en Curso)"
                                                                    >
                                                                        <Play className="w-2.5 h-2.5" />
                                                                        <span>Iniciar</span>
                                                                    </button>
                                                                )}
                                                                {order.estado === 'EN_CURSO' && (
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            navigate(`/work-orders/${order.id}/report`);
                                                                        }}
                                                                        className="flex items-center gap-0.5 px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-bold text-[9px] uppercase transition-colors"
                                                                        title="Cerrar Reporte"
                                                                    >
                                                                        <Check className="w-2.5 h-2.5" />
                                                                        <span>Cerrar</span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Modal / Slide-Over: Detalle Completo de Orden de Trabajo */}
            {selectedOrder && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none max-w-lg w-full p-5 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#333639]">
                            <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-black text-amber-500">
                                    {selectedOrder.numeroOt}
                                </span>
                                <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 ${
                                    selectedOrder.estado === 'COMPLETADA'
                                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                        : selectedOrder.estado === 'EN_CURSO'
                                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                            : 'bg-slate-200 dark:bg-[#25282c] text-slate-700 dark:text-slate-300'
                                }`}>
                                    {selectedOrder.estado}
                                </span>
                            </div>
                            <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Datos Sede & Cliente */}
                        <div className="p-3 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] space-y-2">
                            <div>
                                <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Sede y Cliente</span>
                                <h3 className="font-heading font-black text-slate-800 dark:text-slate-100 text-sm">
                                    {selectedOrder.serviceNombre}
                                </h3>
                                <p className="text-xs text-amber-500 font-bold">{selectedOrder.clientRazonSocial}</p>
                                <p className="text-[11px] text-slate-400 mt-0.5">{selectedOrder.direccionFisica || 'Sin dirección física especificada'}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-[#333639] text-xs">
                                <div>
                                    <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Tipo de Trabajo</span>
                                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{selectedOrder.tipo}</span>
                                </div>
                                <div>
                                    <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Fecha Programada</span>
                                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                                        {selectedOrder.fechaProgramada ? selectedOrder.fechaProgramada.replace('T', ' ').slice(0, 16) : 'Sin agendar'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Descripción */}
                        <div>
                            <span className="text-[11px] font-mono font-bold uppercase text-slate-600 dark:text-slate-400 block mb-1">
                                Tareas e Instrucciones Técnicas
                            </span>
                            <div className="p-3 bg-white dark:bg-[#141517] border border-slate-200 dark:border-[#333639] text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans">
                                {selectedOrder.descripcion || 'Sin descripción detallada.'}
                            </div>
                        </div>

                        {/* Acciones de Estado & Navegación */}
                        <div className="p-3 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] space-y-2">
                            <span className="text-[10px] font-mono font-bold uppercase text-amber-500 block">
                                Control de Estado Operativo
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {selectedOrder.estado !== 'EN_CURSO' && selectedOrder.estado !== 'COMPLETADA' && (
                                    <button
                                        onClick={() => handleStatusTransition(selectedOrder.id!, 'EN_CURSO')}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase transition-colors"
                                    >
                                        <Play className="w-3.5 h-3.5" />
                                        <span>Iniciar Visita (En Curso)</span>
                                    </button>
                                )}
                                {selectedOrder.estado !== 'PENDIENTE' && selectedOrder.estado !== 'COMPLETADA' && (
                                    <button
                                        onClick={() => handleStatusTransition(selectedOrder.id!, 'PENDIENTE')}
                                        className="px-3 py-1.5 bg-slate-200 dark:bg-[#25282c] hover:bg-slate-300 text-slate-700 dark:text-slate-200 font-heading font-bold text-xs uppercase transition-colors"
                                    >
                                        Volver a Pendiente
                                    </button>
                                )}
                                {selectedOrder.fechaProgramada && (
                                    <button
                                        onClick={() => handleUnschedule(selectedOrder.id!)}
                                        className="px-3 py-1.5 border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 font-heading font-bold text-xs uppercase transition-colors"
                                    >
                                        Desprogramar a Bandeja
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Botones de Pie */}
                        <div className="pt-2 flex items-center justify-between border-t border-slate-200 dark:border-[#333639]">
                            <button
                                onClick={() => setSelectedOrder(null)}
                                className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none transition-colors"
                            >
                                Cerrar
                            </button>
                            <button
                                onClick={() => navigate(`/work-orders/${selectedOrder.id}/report`)}
                                className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-bold text-xs uppercase tracking-wider transition-colors"
                            >
                                <FileText className="w-3.5 h-3.5" />
                                <span>Abrir Reporte de Campo</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Asignar a Día & Técnico */}
            {assignModal.open && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none max-w-md w-full p-5 shadow-2xl">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#333639]">
                            <h3 className="text-sm font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                                {assignModal.order ? 'Agendar Orden de Trabajo' : 'Crear & Agendar Preventivo'}
                            </h3>
                            <button onClick={() => setAssignModal({ open: false })} className="text-slate-400 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleConfirmAssign} className="mt-4 space-y-3">
                            <div className="p-3 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] text-xs space-y-1">
                                <span className="text-[10px] font-mono font-bold text-amber-500 uppercase block">Detalle de la Visita</span>
                                <div className="font-bold text-slate-800 dark:text-slate-100">
                                    {assignModal.order?.serviceNombre || assignModal.suggestion?.serviceNombre}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                    {assignModal.order?.clientRazonSocial || assignModal.suggestion?.clientRazonSocial}
                                </div>
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                                    {assignModal.order?.descripcion || assignModal.suggestion?.motivo}
                                </p>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Día de Ejecución en Campo *
                                </label>
                                <select
                                    required
                                    value={assignModal.targetDate || ''}
                                    onChange={(e) => setAssignModal({ ...assignModal, targetDate: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                >
                                    {weekDays.map(d => (
                                        <option key={d.iso} value={d.iso}>
                                            {d.name} {d.dayNumber} {d.monthName} {d.isToday ? '(HOY)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Técnico Asignado (Opcional)
                                </label>
                                <select
                                    value={assignModal.tecnicoId || ''}
                                    onChange={(e) => setAssignModal({ ...assignModal, tecnicoId: parseInt(e.target.value) || undefined })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                >
                                    <option value="">Sin técnico asignado (Pendiente)</option>
                                    {technicians.map(t => (
                                        <option key={t.id} value={t.id}>
                                            {t.nombre} {t.apellido} ({t.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {errorMsg && (
                                <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{errorMsg}</span>
                                </div>
                            )}

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#333639]">
                                <button
                                    type="button"
                                    onClick={() => setAssignModal({ open: false })}
                                    className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-1.5 text-xs font-heading font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-none shadow-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                                >
                                    {saving ? 'Guardando...' : 'Confirmar Asignación'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Crear Nueva OT Rápida */}
            {quickCreateModal.open && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none max-w-md w-full p-5 shadow-2xl">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#333639]">
                            <h3 className="text-sm font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                                {quickCreateModal.targetDate ? 'Nueva Orden para el Día' : 'Nueva Orden Sin Fecha (Bandeja)'}
                            </h3>
                            <button onClick={() => setQuickCreateModal({ open: false })} className="text-slate-400 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleQuickCreateOrder} className="mt-4 space-y-3">
                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Sede / Servicio *
                                </label>
                                <select
                                    required
                                    value={quickOrderForm.serviceId || ''}
                                    onChange={(e) => setQuickOrderForm({ ...quickOrderForm, serviceId: parseInt(e.target.value) })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                >
                                    <option value="" disabled>Selecciona una sede o planta</option>
                                    {services.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {s.nombre} ({s.clientRazonSocial})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Tipo de Servicio
                                    </label>
                                    <select
                                        value={quickOrderForm.tipo}
                                        onChange={(e) => setQuickOrderForm({ ...quickOrderForm, tipo: e.target.value as any })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                    >
                                        <option value="PREVENTIVO">Preventivo</option>
                                        <option value="CORRECTIVO">Correctivo / Reparación</option>
                                        <option value="SERVICE_MAYOR">Service Mayor</option>
                                        <option value="INSPECCION">Inspección</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Técnico
                                    </label>
                                    <select
                                        value={quickOrderForm.tecnicoId || ''}
                                        onChange={(e) => setQuickOrderForm({ ...quickOrderForm, tecnicoId: parseInt(e.target.value) || undefined })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                    >
                                        <option value="">Sin asignar</option>
                                        {technicians.map(t => (
                                            <option key={t.id} value={t.id}>
                                                {t.nombre} {t.apellido}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Descripción del Trabajo a Realizar *
                                </label>
                                <textarea
                                    required
                                    rows={3}
                                    placeholder="Detalle de tareas electromecánicas, equipos involucrados, etc."
                                    value={quickOrderForm.descripcion}
                                    onChange={(e) => setQuickOrderForm({ ...quickOrderForm, descripcion: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            {errorMsg && (
                                <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{errorMsg}</span>
                                </div>
                            )}

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#333639]">
                                <button
                                    type="button"
                                    onClick={() => setQuickCreateModal({ open: false })}
                                    className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-1.5 text-xs font-heading font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-none shadow-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                                >
                                    {saving ? 'Creando...' : 'Crear Orden'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
