import React, { useState, useEffect } from 'react';
import { crmApi } from '../api/crm';
import type { ClientDto, ServiceDto, ContactDto } from '../api/crm';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, Plus, MapPin, Wrench, Phone, Mail, X, Edit3, AlertCircle, Users, Trash2
} from 'lucide-react';

export function ClientDetail() {
    const { id } = useParams<{ id: string }>();
    const [client, setClient] = useState<ClientDto | null>(null);
    const [services, setServices] = useState<ServiceDto[]>([]);
    const [contacts, setContacts] = useState<ContactDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [showNewServiceModal, setShowNewServiceModal] = useState(false);
    const [showEditClientModal, setShowEditClientModal] = useState(false);
    const [showContactModal, setShowContactModal] = useState(false);
    const [editingContact, setEditingContact] = useState<ContactDto | null>(null);
    const [savingClient, setSavingClient] = useState(false);
    const [savingContact, setSavingContact] = useState(false);
    const [clientError, setClientError] = useState<string | null>(null);
    const [contactError, setContactError] = useState<string | null>(null);

    const [clientEditForm, setClientEditForm] = useState<Partial<ClientDto>>({});

    const [serviceForm, setServiceForm] = useState<Partial<ServiceDto>>({
        nombre: '',
        direccionFisica: '',
        frecuenciaVisita: 'MENSUAL',
        diasAvisoAlerta: 7,
    });

    const [contactForm, setContactForm] = useState<Partial<ContactDto>>({
        nombre: '',
        cargo: '',
        telefono: '',
        email: '',
        notas: '',
        serviceId: undefined,
    });

    const navigate = useNavigate();

    useEffect(() => {
        if (id) {
            loadData(parseInt(id));
        }
    }, [id]);

    const loadData = async (clientId: number) => {
        try {
            setLoading(true);
            const [clientRes, servicesRes, contactsRes] = await Promise.all([
                crmApi.getClientById(clientId),
                crmApi.getServicesByClient(clientId),
                crmApi.getContactsByClient(clientId).catch(() => ({ data: [] as ContactDto[] }))
            ]);
            setClient(clientRes.data);
            setServices(servicesRes.data);
            setContacts(contactsRes.data.length > 0 ? contactsRes.data : (clientRes.data.contacts || []));
        } catch (e) {
            console.error('Error loading client 360 data:', e);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenEditClient = () => {
        if (!client) return;
        setClientEditForm({
            razonSocial: client.razonSocial || '',
            cuitRut: client.cuitRut || '',
            condicionFiscal: client.condicionFiscal || 'Responsable Inscripto',
            direccionFiscal: client.direccionFiscal || '',
            telefonoGeneral: client.telefonoGeneral || '',
            emailComercial: client.emailComercial || '',
            notas: client.notas || '',
            activo: client.activo ?? true
        });
        setClientError(null);
        setShowEditClientModal(true);
    };

    const handleSaveClient = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!client || !clientEditForm.razonSocial) return;

        try {
            setSavingClient(true);
            setClientError(null);
            await crmApi.updateClient(client.id!, clientEditForm as ClientDto);
            setShowEditClientModal(false);
            loadData(client.id!);
        } catch (e: any) {
            console.error('Error updating client:', e);
            setClientError(e.response?.data?.message || e.message || 'Error al actualizar el cliente');
        } finally {
            setSavingClient(false);
        }
    };

    const handleCreateService = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!client || !serviceForm.nombre || !serviceForm.direccionFisica) return;

        try {
            await crmApi.createService({
                ...serviceForm,
                clientId: client.id!,
                frecuenciaVisita: serviceForm.frecuenciaVisita || 'MENSUAL',
            } as ServiceDto);
            setShowNewServiceModal(false);
            setServiceForm({ nombre: '', direccionFisica: '', frecuenciaVisita: 'MENSUAL', diasAvisoAlerta: 7 });
            loadData(client.id!);
        } catch (e) {
            console.error('Error creating service:', e);
        }
    };

    const handleOpenCreateContact = () => {
        setEditingContact(null);
        setContactError(null);
        setContactForm({
            nombre: '',
            cargo: '',
            telefono: '',
            email: '',
            notas: '',
            serviceId: undefined,
        });
        setShowContactModal(true);
    };

    const handleOpenEditContact = (c: ContactDto) => {
        setEditingContact(c);
        setContactError(null);
        setContactForm({
            nombre: c.nombre || '',
            cargo: c.cargo || '',
            telefono: c.telefono || '',
            email: c.email || '',
            notas: c.notas || '',
            serviceId: c.serviceId,
        });
        setShowContactModal(true);
    };

    const handleSaveContact = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!client?.id || !contactForm.nombre) return;
        try {
            setSavingContact(true);
            setContactError(null);
            const payload: ContactDto = {
                nombre: contactForm.nombre,
                cargo: contactForm.cargo || '',
                telefono: contactForm.telefono || '',
                email: contactForm.email || '',
                notas: contactForm.notas || '',
                clientId: client.id,
                serviceId: contactForm.serviceId || undefined,
            };
            if (editingContact?.id) {
                await crmApi.updateContact(editingContact.id, payload);
            } else {
                await crmApi.createContact(payload);
            }
            setShowContactModal(false);
            loadData(client.id);
        } catch (err: any) {
            console.error('Error saving contact:', err);
            setContactError(err.response?.data?.message || err.message || 'Error al guardar contacto');
        } finally {
            setSavingContact(false);
        }
    };

    const handleDeleteContact = async (contact: ContactDto) => {
        if (!contact.id || !client?.id) return;
        if (!window.confirm(`¿Eliminar al contacto "${contact.nombre}"?`)) return;
        try {
            await crmApi.deleteContact(contact.id);
            loadData(client.id);
        } catch (err) {
            console.error('Error deleting contact:', err);
            alert('No se pudo eliminar el contacto.');
        }
    };

    if (loading) {
        return <div className="py-20 text-center text-xs font-mono text-slate-400 uppercase tracking-widest">Cargando vista 360° del cliente...</div>;
    }

    if (!client) {
        return (
            <div className="py-20 text-center">
                <p className="text-slate-400 text-xs">Cliente no encontrado</p>
                <button onClick={() => navigate('/clients')} className="mt-3 text-amber-500 font-bold text-xs uppercase">
                    Volver al listado
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Navigation / Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-300 dark:border-[#333639]">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate('/clients')}
                        className="p-2 text-slate-400 hover:text-white hover:bg-slate-200 dark:hover:bg-[#282a2d] rounded-none transition-colors"
                        title="Volver a Clientes"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="w-2.5 h-6 bg-amber-500 inline-block"></span>
                            <h1 className="text-xl sm:text-2xl font-heading font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                                {client.razonSocial}
                            </h1>
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-none bg-amber-500/10 text-amber-500 border border-amber-500/30">
                                {client.cuitRut || 'CUIT no asignado'}
                            </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 pl-4.5 font-mono">{client.direccionFiscal || 'Sin dirección fiscal registrada'}</p>
                    </div>
                </div>

                <button
                    onClick={handleOpenEditClient}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-100 dark:bg-[#1e2022] hover:bg-slate-200 dark:hover:bg-[#282a2d] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-[#333639] rounded-none font-heading font-bold text-xs uppercase tracking-wider transition-colors shadow-xs self-start sm:self-auto"
                >
                    <Edit3 className="w-3.5 h-3.5 text-amber-500" />
                    <span>Editar Cliente</span>
                </button>
            </div>

            {/* Client Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-[#1e2022] p-4 rounded-none border border-slate-300 dark:border-[#333639] shadow-xs space-y-2">
                    <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Datos Fiscales & Contacto</h3>
                    <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                        <div><strong className="text-slate-700 dark:text-slate-200">Condición Fiscal:</strong> {client.condicionFiscal || 'N/A'}</div>
                        <div><strong className="text-slate-700 dark:text-slate-200">Teléfono:</strong> {client.telefonoGeneral || 'N/A'}</div>
                        <div><strong className="text-slate-700 dark:text-slate-200">Email:</strong> {client.emailComercial || 'N/A'}</div>
                    </div>
                </div>

                <div className="bg-white dark:bg-[#1e2022] p-4 rounded-none border border-slate-300 dark:border-[#333639] shadow-xs space-y-2">
                    <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Resumen Operativo</h3>
                    <div className="grid grid-cols-2 gap-2 text-center">
                        <div className="p-2.5 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639]">
                            <span className="block text-2xl font-heading font-black text-amber-500">{services.length}</span>
                            <span className="text-[9px] font-mono uppercase font-bold text-slate-400">Sedes Activas</span>
                        </div>
                        <div className="p-2.5 bg-slate-50 dark:bg-[#141517] border border-slate-200 dark:border-[#333639]">
                            <span className="block text-2xl font-heading font-black text-slate-800 dark:text-slate-100">{client.totalEquipos || 0}</span>
                            <span className="text-[9px] font-mono uppercase font-bold text-slate-400">Equipos Asignados</span>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-[#1e2022] p-4 rounded-none border border-slate-300 dark:border-[#333639] shadow-xs space-y-2">
                    <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Observaciones de Acceso</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                        {client.notas || 'Sin instrucciones especiales registradas.'}
                    </p>
                </div>
            </div>

            {/* Contactos Section (CRUD completo) */}
            <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#333639]">
                    <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-500" />
                        <h2 className="text-sm font-heading font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                            Contactos y Responsables ({contacts.length})
                        </h2>
                    </div>
                    <button
                        onClick={handleOpenCreateContact}
                        className="flex items-center gap-1.5 px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase tracking-wider rounded-none shadow-xs transition-colors"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nuevo Contacto</span>
                    </button>
                </div>

                {contacts.length === 0 ? (
                    <div className="p-6 text-center bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none">
                        <Users className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                        <p className="text-xs text-slate-400">Sin contactos registrados para este cliente.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {contacts.map((contact) => {
                            const linkedService = services.find(s => s.id === contact.serviceId);
                            return (
                                <div
                                    key={contact.id}
                                    className="bg-white dark:bg-[#1e2022] p-4 border border-slate-300 dark:border-[#333639] shadow-xs space-y-2"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="font-bold text-xs text-slate-800 dark:text-slate-100">{contact.nombre}</div>
                                            {contact.cargo && (
                                                <div className="text-[11px] font-mono text-amber-500">{contact.cargo}</div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                onClick={() => handleOpenEditContact(contact)}
                                                className="p-1 text-slate-400 hover:text-amber-500"
                                                title="Editar contacto"
                                            >
                                                <Edit3 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteContact(contact)}
                                                className="p-1 text-slate-400 hover:text-rose-500"
                                                title="Eliminar contacto"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                                        {contact.telefono && (
                                            <div className="flex items-center gap-1.5">
                                                <Phone className="w-3 h-3 text-slate-400" />
                                                <span>{contact.telefono}</span>
                                            </div>
                                        )}
                                        {contact.email && (
                                            <div className="flex items-center gap-1.5">
                                                <Mail className="w-3 h-3 text-slate-400" />
                                                <span className="truncate">{contact.email}</span>
                                            </div>
                                        )}
                                        {linkedService && (
                                            <div className="inline-block mt-1 px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-[#141517] border border-slate-200 dark:border-[#333639] text-slate-500">
                                                Sede: {linkedService.nombre}
                                            </div>
                                        )}
                                        {contact.notas && (
                                            <p className="text-[11px] text-slate-400 italic pt-1">{contact.notas}</p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Sedes / Servicios Section */}
            <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#333639]">
                    <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-amber-500" />
                        <h2 className="text-sm font-heading font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                            Sedes Físicas y Puntos de Servicio ({services.length})
                        </h2>
                    </div>
                    <button
                        onClick={() => setShowNewServiceModal(true)}
                        className="flex items-center gap-1.5 px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-heading font-bold text-xs uppercase tracking-wider rounded-none shadow-xs transition-colors"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nueva Sede</span>
                    </button>
                </div>

                {services.length === 0 ? (
                    <div className="p-8 text-center bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] rounded-none">
                        <MapPin className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="text-xs text-slate-400">No hay sedes asociadas a esta empresa cliente.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {services.map((srv) => (
                            <div
                                key={srv.id}
                                onClick={() => navigate(`/services/${srv.id}`)}
                                className="bg-white dark:bg-[#1e2022] p-4 border border-slate-300 dark:border-[#333639] hover:border-amber-500 dark:hover:border-amber-500 cursor-pointer transition-colors shadow-xs space-y-3"
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h3 className="text-sm font-heading font-bold text-slate-800 dark:text-slate-100 uppercase">
                                            {srv.nombre}
                                        </h3>
                                        <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                            <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                                            <span>{srv.direccionFisica}</span>
                                        </div>
                                    </div>
                                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-slate-100 dark:bg-[#141517] border border-slate-300 dark:border-[#333639] text-slate-600 dark:text-slate-300 uppercase">
                                        {srv.frecuenciaVisita}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-[#333639] text-[11px] font-mono">
                                    <div className="text-slate-500">
                                        Última visita: <span className="text-slate-700 dark:text-slate-300 font-bold">{srv.fechaUltimaVisita || 'N/A'}</span>
                                    </div>
                                    <div className="text-slate-500 text-right">
                                        Próx. límite: <span className="text-amber-500 font-bold">
                                            {srv.frecuenciaVisita === 'A_DEMANDA'
                                                ? 'A Demanda'
                                                : srv.fechaProximaVisitaLimite
                                                    ? new Date(srv.fechaProximaVisitaLimite + 'T00:00:00').toLocaleDateString('es-AR')
                                                    : 'Sin programar'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Modal Crear / Editar Contacto */}
            {showContactModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] w-full max-w-lg shadow-2xl p-6 relative">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-[#333639] mb-4">
                            <div>
                                <h2 className="text-sm font-heading font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                                    {editingContact ? 'Editar Contacto' : 'Nuevo Contacto'}
                                </h2>
                                <p className="text-[11px] text-slate-400">Responsable técnico o comercial de {client.razonSocial}</p>
                            </div>
                            <button onClick={() => setShowContactModal(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveContact} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Nombre *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Juan Pérez"
                                        value={contactForm.nombre || ''}
                                        onChange={(e) => setContactForm({ ...contactForm, nombre: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Cargo</label>
                                    <input
                                        type="text"
                                        placeholder="Jefe de Mantenimiento"
                                        value={contactForm.cargo || ''}
                                        onChange={(e) => setContactForm({ ...contactForm, cargo: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Teléfono</label>
                                    <input
                                        type="text"
                                        placeholder="+54 9 221 ..."
                                        value={contactForm.telefono || ''}
                                        onChange={(e) => setContactForm({ ...contactForm, telefono: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Email</label>
                                    <input
                                        type="email"
                                        placeholder="juan@empresa.com"
                                        value={contactForm.email || ''}
                                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Sede Asociada (Opcional)</label>
                                <select
                                    value={contactForm.serviceId || ''}
                                    onChange={(e) => setContactForm({ ...contactForm, serviceId: e.target.value ? parseInt(e.target.value) : undefined })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                >
                                    <option value="">Contacto general de la empresa</option>
                                    {services.map(s => (
                                        <option key={s.id} value={s.id}>{s.nombre}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Notas</label>
                                <textarea
                                    rows={2}
                                    value={contactForm.notas || ''}
                                    onChange={(e) => setContactForm({ ...contactForm, notas: e.target.value })}
                                    className="w-full text-xs p-2 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            {contactError && (
                                <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{contactError}</span>
                                </div>
                            )}

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#333639]">
                                <button type="button" onClick={() => setShowContactModal(false)} className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none">
                                    Cancelar
                                </button>
                                <button type="submit" disabled={savingContact} className="px-4 py-1.5 text-xs font-heading font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-none uppercase tracking-wider disabled:opacity-50">
                                    {savingContact ? 'Guardando...' : editingContact ? 'Guardar Cambios' : 'Crear Contacto'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Editar Cliente */}
            {showEditClientModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] w-full max-w-lg shadow-2xl p-6 relative">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-[#333639] mb-4">
                            <div>
                                <h2 className="text-sm font-heading font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                                    Editar Cliente Industrial
                                </h2>
                                <p className="text-[11px] text-slate-400">Actualiza los datos comerciales y de contacto</p>
                            </div>
                            <button
                                onClick={() => setShowEditClientModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveClient} className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Razón Social *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={clientEditForm.razonSocial || ''}
                                    onChange={(e) => setClientEditForm({ ...clientEditForm, razonSocial: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-bold"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        CUIT / RUT
                                    </label>
                                    <input
                                        type="text"
                                        value={clientEditForm.cuitRut || ''}
                                        onChange={(e) => setClientEditForm({ ...clientEditForm, cuitRut: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Condición Fiscal
                                    </label>
                                    <select
                                        value={clientEditForm.condicionFiscal || 'Responsable Inscripto'}
                                        onChange={(e) => setClientEditForm({ ...clientEditForm, condicionFiscal: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    >
                                        <option value="Responsable Inscripto">Resp. Inscripto</option>
                                        <option value="Monotributo">Monotributo</option>
                                        <option value="Exento">Exento</option>
                                        <option value="Consumidor Final">Cons. Final</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Dirección Fiscal
                                </label>
                                <input
                                    type="text"
                                    value={clientEditForm.direccionFiscal || ''}
                                    onChange={(e) => setClientEditForm({ ...clientEditForm, direccionFiscal: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Teléfono General
                                    </label>
                                    <input
                                        type="text"
                                        value={clientEditForm.telefonoGeneral || ''}
                                        onChange={(e) => setClientEditForm({ ...clientEditForm, telefonoGeneral: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                        Email Comercial
                                    </label>
                                    <input
                                        type="email"
                                        value={clientEditForm.emailComercial || ''}
                                        onChange={(e) => setClientEditForm({ ...clientEditForm, emailComercial: e.target.value })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                                    Observaciones / Requisitos de Acceso
                                </label>
                                <textarea
                                    rows={3}
                                    value={clientEditForm.notas || ''}
                                    onChange={(e) => setClientEditForm({ ...clientEditForm, notas: e.target.value })}
                                    className="w-full text-xs p-2 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            {clientError && (
                                <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{clientError}</span>
                                </div>
                            )}

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#333639]">
                                <button
                                    type="button"
                                    onClick={() => setShowEditClientModal(false)}
                                    className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingClient}
                                    className="px-4 py-1.5 text-xs font-heading font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-none shadow-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                                >
                                    {savingClient ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Nueva Sede */}
            {showNewServiceModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#1e2022] border border-slate-300 dark:border-[#333639] w-full max-w-lg shadow-2xl p-6 relative">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-[#333639] mb-4">
                            <div>
                                <h2 className="text-sm font-heading font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                                    Nueva Sede / Punto de Servicio
                                </h2>
                                <p className="text-[11px] text-slate-400">Asocia una ubicación física a {client.razonSocial}</p>
                            </div>
                            <button
                                onClick={() => setShowNewServiceModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateService} className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Nombre de la Sede *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Planta Principal / Edificio Central"
                                    value={serviceForm.nombre}
                                    onChange={(e) => setServiceForm({ ...serviceForm, nombre: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Dirección Física de Instalación *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Calle 123, Parque Industrial"
                                    value={serviceForm.direccionFisica}
                                    onChange={(e) => setServiceForm({ ...serviceForm, direccionFisica: e.target.value })}
                                    className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Periodicidad Preventiva</label>
                                    <select
                                        value={serviceForm.frecuenciaVisita}
                                        onChange={(e) => setServiceForm({ ...serviceForm, frecuenciaVisita: e.target.value as any })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500"
                                    >
                                        <option value="SEMANAL">Semanal</option>
                                        <option value="QUINCENAL">Quincenal</option>
                                        <option value="MENSUAL">Mensual</option>
                                        <option value="BIMESTRAL">Bimestral</option>
                                        <option value="TRIMESTRAL">Trimestral</option>
                                        <option value="SEMESTRAL">Semestral</option>
                                        <option value="ANUAL">Anual</option>
                                        <option value="A_DEMANDA">A Demanda</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Días Aviso Alerta</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={serviceForm.diasAvisoAlerta}
                                        onChange={(e) => setServiceForm({ ...serviceForm, diasAvisoAlerta: parseInt(e.target.value) })}
                                        className="w-full text-xs p-2.5 rounded-none border border-slate-300 dark:border-[#333639] bg-white dark:bg-[#141517] text-slate-800 dark:text-slate-100 outline-none focus:border-amber-500 font-mono"
                                    />
                                </div>
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-[#333639]">
                                <button
                                    type="button"
                                    onClick={() => setShowNewServiceModal(false)}
                                    className="px-3.5 py-1.5 text-xs font-bold text-slate-400 hover:text-white rounded-none transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-1.5 text-xs font-heading font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-none shadow-xs uppercase tracking-wider transition-colors"
                                >
                                    Crear Sede
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
