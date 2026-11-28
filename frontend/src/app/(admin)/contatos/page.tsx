'use client';

import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { Building2, Edit2, Mail, Phone, Search, Trash2, User, Users } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { CharacterLimitHint } from '@/components/ui/CharacterLimitHint';
import { RequiredMark } from '@/components/ui/RequiredMark';
import api, { getApiErrorMessage } from '@/services/api';
import { Client } from '@/types';

type PersonType = 'Física' | 'Jurídica';
type ContactCategory = 'Cliente' | 'Fornecedor';

interface ClientForm {
  name: string;
  email: string;
  phone: string;
  contactType: ContactCategory;
  personType: PersonType;
  cpfCnpj: string;
  birthDate: string;
  address: string;
  addressNumber: string;
  addressComplement: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
}

const emptyForm: ClientForm = {
  name: '',
  email: '',
  phone: '',
  contactType: 'Cliente',
  personType: 'Física',
  cpfCnpj: '',
  birthDate: '',
  address: '',
  addressNumber: '',
  addressComplement: '',
  neighborhood: '',
  city: '',
  state: '',
  zipCode: '',
};

export default function ClientesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterTipo, setFilterTipo] = useState('');
  const [formData, setFormData] = useState<ClientForm>(emptyForm);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchClients = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/clients');
      setClients(data);
    } catch (err) {
      console.error('Erro ao buscar clientes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void fetchClients();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const handleOpenModal = () => {
      setEditingClient(null);
      setFormData({
        ...emptyForm,
        contactType: filterCategory === 'Fornecedor' ? 'Fornecedor' : 'Cliente',
      });
      setErrorMsg(null);
      setIsModalOpen(true);
    };

    window.addEventListener('open-new-modal', handleOpenModal);
    return () => window.removeEventListener('open-new-modal', handleOpenModal);
  }, [filterCategory]);

  const handleEdit = (client: Client) => {
    setEditingClient(client);
    setFormData({
      name: client.name || '',
      email: client.email || '',
      phone: client.phone || '',
      contactType: client.contactType === 'Fornecedor' ? 'Fornecedor' : 'Cliente',
      personType: client.personType === 'Jurídica' ? 'Jurídica' : 'Física',
      cpfCnpj: client.cpfCnpj || '',
      birthDate: client.birthDate ? client.birthDate.slice(0, 10) : '',
      address: client.address || '',
      addressNumber: client.addressNumber || '',
      addressComplement: client.addressComplement || '',
      neighborhood: client.neighborhood || '',
      city: client.city || '',
      state: client.state || '',
      zipCode: client.zipCode || '',
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setErrorMsg('O campo Nome / Empresa é obrigatório.');
      return;
    }
    
    try {
      const payload = {
        ...formData,
        birthDate: formData.birthDate || undefined,
        canAccess: false,
      };

      if (editingClient) {
        await api.put(`/clients/${editingClient.id}`, payload);
      } else {
        await api.post('/clients', payload);
      }

      setIsModalOpen(false);
      fetchClients();
    } catch (err) {
      console.error('Erro ao salvar contato:', err);
      setErrorMsg(getApiErrorMessage(err, 'Erro ao salvar contato.'));
    }
  };

  const confirmDelete = (id: string) => {
    setDeletingId(id);
    setIsDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    try {
      if (deletingId) await api.delete(`/clients/${deletingId}`);
      setIsDeleteModalOpen(false);
      fetchClients();
    } catch (err) {
      console.error('Erro ao excluir contato:', err);
    }
  };

  const filteredClients = clients.filter((client) => {
    const search = searchQuery.toLowerCase();
    const matchesSearch =
      client.name.toLowerCase().includes(search) ||
      (client.email || '').toLowerCase().includes(search) ||
      (client.phone || '').includes(searchQuery) ||
      (client.cpfCnpj || '').includes(searchQuery);

    const clientCategory = client.contactType === 'Fornecedor' ? 'Fornecedor' : 'Cliente';
    const matchesCategory = filterCategory ? clientCategory === filterCategory : true;
    const matchesTipo = filterTipo ? client.personType === filterTipo : true;

    return matchesSearch && matchesCategory && matchesTipo;
  });

  const totalContatos = clients.length;
  const totalClientes = clients.filter((c) => (c.contactType || 'Cliente') !== 'Fornecedor').length;
  const totalFornecedores = clients.filter((c) => c.contactType === 'Fornecedor').length;
  const pessoasFisicas = filteredClients.filter((client) => client.personType !== 'Jurídica').length;
  const empresasPJ = filteredClients.filter((client) => client.personType === 'Jurídica').length;

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          label={filterCategory === 'Fornecedor' ? 'Total de Fornecedores' : filterCategory === 'Cliente' ? 'Total de Clientes' : 'Total de Contatos'}
          value={filterCategory === 'Fornecedor' ? totalFornecedores : filterCategory === 'Cliente' ? totalClientes : totalContatos}
          icon={<Users className="w-6 h-6" />}
          color={filterCategory === 'Fornecedor' ? 'bg-purple-600' : 'bg-primary'}
        />
        <StatCard label="Pessoas Físicas" value={pessoasFisicas} icon={<User className="w-6 h-6" />} color="bg-emerald-500" />
        <StatCard label="Empresas (PJ)" value={empresasPJ} icon={<Building2 className="w-6 h-6" />} color="bg-blue-500" />
      </section>

      {/* Barra de Busca e Filtros */}
      <section className="bg-surface-container-low p-6 rounded-xl border border-white">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-on-surface-variant" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-surface-container-lowest border-none rounded-lg text-sm focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-on-surface-variant/50 outline-none text-slate-800"
              placeholder="Buscar por nome, email, telefone ou documento..."
              type="text"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full px-4 py-2.5 bg-surface-container-lowest border-none rounded-lg text-sm focus:ring-2 focus:ring-primary/20 transition-all text-slate-700 outline-none font-medium"
            >
              <option value="">Todos os Contatos</option>
              <option value="Cliente">Apenas Clientes</option>
              <option value="Fornecedor">Apenas Fornecedores</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={filterTipo}
              onChange={(e) => setFilterTipo(e.target.value)}
              className="w-full px-4 py-2.5 bg-surface-container-lowest border-none rounded-lg text-sm focus:ring-2 focus:ring-primary/20 transition-all text-slate-700 outline-none"
            >
              <option value="">Todos os Tipos (PF / PJ)</option>
              <option value="Física">Pessoa Física</option>
              <option value="Jurídica">Pessoa Jurídica</option>
            </select>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden border border-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Nome / Empresa</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Categoria</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Contato</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Documento</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Tipo</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">Carregando contatos...</td></tr>
              ) : filteredClients.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">Nenhum contato encontrado.</td></tr>
              ) : filteredClients.map((client) => {
                const isFornecedor = client.contactType === 'Fornecedor';
                return (
                  <tr key={client.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          isFornecedor
                            ? 'bg-purple-100 text-purple-600'
                            : client.personType === 'Jurídica'
                            ? 'bg-blue-100 text-blue-600'
                            : 'bg-emerald-100 text-emerald-600'
                        }`}>
                          {client.personType === 'Jurídica' ? <Building2 className="w-5 h-5" /> : <User className="w-5 h-5" />}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">{client.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold tracking-tight ${
                        isFornecedor
                          ? 'bg-purple-100 text-purple-700 border border-purple-200'
                          : 'bg-blue-100 text-blue-700 border border-blue-200'
                      }`}>
                        {isFornecedor ? 'Fornecedor' : 'Cliente'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm text-slate-600"><Mail className="w-3.5 h-3.5 text-slate-400" />{client.email || '-'}</div>
                        <div className="flex items-center gap-2 text-sm text-slate-600"><Phone className="w-3.5 h-3.5 text-slate-400" />{client.phone || '-'}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">{client.cpfCnpj || '-'}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-bold tracking-tight uppercase ${client.personType === 'Jurídica' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {client.personType === 'Jurídica' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => handleEdit(client)} className="p-2 text-on-surface-variant hover:text-primary hover:bg-slate-50 rounded-lg transition-colors" title="Editar"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => confirmDelete(client.id)} className="p-2 text-on-surface-variant hover:text-error hover:bg-red-50 rounded-lg transition-colors" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Criar / Editar Contato */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingClient ? `Editar ${formData.contactType}` : `Novo ${formData.contactType}`}>
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm font-medium border border-red-100">
              {errorMsg}
            </div>
          )}

          {/* Seleção de Categoria: Cliente ou Fornecedor */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
              Classificação do Contato <RequiredMark />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, contactType: 'Cliente' })}
                className={`py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  formData.contactType === 'Cliente'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Cliente
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, contactType: 'Fornecedor' })}
                className={`py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  formData.contactType === 'Fornecedor'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Fornecedor
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nome {formData.personType === 'Jurídica' ? 'da Empresa / Razão Social' : 'Completo'} <RequiredMark />
            </label>
            <input
              type="text"
              aria-describedby="contatos-name-limit" maxLength={100} value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder={formData.contactType === 'Fornecedor' ? 'Ex: Fornecedor de TI, Papelaria, etc.' : 'Nome do cliente'}
              className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <CharacterLimitHint id="contatos-name-limit" length={formData.name.length} limit={100} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormInput label="E-mail" maxLength={70} value={formData.email} onChange={(value) => setFormData({ ...formData, email: value })} type="email" />
            <FormInput label="Telefone" maxLength={20} value={formData.phone} onChange={(value) => setFormData({ ...formData, phone: value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Pessoa</label>
              <select value={formData.personType} onChange={(e) => setFormData({ ...formData, personType: e.target.value as PersonType })} className="w-full px-4 py-2 border rounded-lg outline-none bg-white">
                <option value="Física">Pessoa Física</option>
                <option value="Jurídica">Pessoa Jurídica</option>
              </select>
            </div>
            <FormInput label={formData.personType === 'Jurídica' ? 'CNPJ' : 'CPF'} maxLength={18} value={formData.cpfCnpj} onChange={(value) => setFormData({ ...formData, cpfCnpj: value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormInput label="Data de nascimento / Fundação" value={formData.birthDate} onChange={(value) => setFormData({ ...formData, birthDate: value })} type="date" />
            <FormInput label="CEP" maxLength={9} value={formData.zipCode} onChange={(value) => setFormData({ ...formData, zipCode: value })} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2"><FormInput label="Endereço" maxLength={100} value={formData.address} onChange={(value) => setFormData({ ...formData, address: value })} /></div>
            <FormInput label="Número" maxLength={10} value={formData.addressNumber} onChange={(value) => setFormData({ ...formData, addressNumber: value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormInput label="Complemento" maxLength={100} value={formData.addressComplement} onChange={(value) => setFormData({ ...formData, addressComplement: value })} />
            <FormInput label="Bairro" maxLength={50} value={formData.neighborhood} onChange={(value) => setFormData({ ...formData, neighborhood: value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormInput label="Cidade" maxLength={50} value={formData.city} onChange={(value) => setFormData({ ...formData, city: value })} />
            <FormInput label="Estado" maxLength={50} value={formData.state} onChange={(value) => setFormData({ ...formData, state: value })} />
          </div>
          <ModalActions onCancel={() => setIsModalOpen(false)} onConfirm={handleSave} confirmLabel="Salvar" />
        </div>
      </Modal>

      <Modal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} title={`Excluir ${formData.contactType}`}>
        <div className="space-y-4">
          <p className="text-slate-600">Deseja excluir este contato da lista de contatos?</p>
          <ModalActions onCancel={() => setIsDeleteModalOpen(false)} onConfirm={handleDelete} confirmLabel="Excluir" destructive />
        </div>
      </Modal>
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: ReactNode; color: string }) {
  return (
    <div className="bg-surface-container-lowest p-6 rounded-xl relative overflow-hidden group">
      <div className={`absolute top-0 left-0 w-1 h-full ${color}`}></div>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-1">{label}</p>
          <h3 className="text-3xl font-extrabold text-slate-900 font-headline">{value}</h3>
        </div>
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-primary">{icon}</div>
      </div>
    </div>
  );
}

function FormInput({ label, value, onChange, maxLength, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string; maxLength?: number }) {
  const id = useId();
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor={id}>{label}</label>
      <input id={id} type={type} maxLength={maxLength} aria-describedby={maxLength ? id + '-limit' : undefined} value={value} onChange={(e) => onChange(e.target.value)} className="w-full px-4 py-2 border rounded-lg outline-none" />
      {maxLength && <CharacterLimitHint id={id + '-limit'} length={value.length} limit={maxLength} />}
    </div>
  );
}

function ModalActions({ onCancel, onConfirm, confirmLabel, destructive = false }: { onCancel: () => void; onConfirm: () => void; confirmLabel: string; destructive?: boolean }) {
  return (
    <div className="pt-4 flex justify-end gap-2 border-t mt-6">
      <button onClick={onCancel} className="px-4 py-2 bg-slate-100 rounded-lg text-slate-700">Cancelar</button>
      <button onClick={onConfirm} className={`px-4 py-2 text-white rounded-lg ${destructive ? 'bg-red-600' : 'bg-blue-600'}`}>{confirmLabel}</button>
    </div>
  );
}
