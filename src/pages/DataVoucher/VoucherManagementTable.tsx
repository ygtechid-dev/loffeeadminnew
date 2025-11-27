import React, { useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";

// Types
interface Voucher {
  id: string;
  title: string;
  description: string;
  category: string;
  voucher_type: string;
  membership_type: string;
  nominal: number;
  point_price: number;
  min_transaction: number;
  stock: number;
  validity_days: number;
  is_active: boolean;
  is_flash_sale: boolean;
  buy_once?: boolean; // NEW: Buy once flag
  flash_sale_price?: number;
  flash_sale_start?: string;
  flash_sale_end?: string;
  original_point_price?: number;
  terms_conditions?: string;
  image_url?: string;
  created_at?: string;
  updated_at?: string;
  target_uid?: string | null;
}

interface PurchasedVoucher {
  id: string;
  firebase_uid: string;
  voucher_code: string;
  title: string;
  nominal: number;
  status: string;
  purchase_date: string;
  expired_date: string;
  used_date?: string;
  category: string;
  terms_conditions?: string;
  min_transaction?: number;
}

interface VoucherStats {
  total: number;
  active: number;
  inactive: number;
  flash: number;
  lowStock: number;
  unlimitedStock: number;
}

// Constants
const API_BASE_URL = "https://api.loffee.id/api";
const VOUCHER_CATEGORIES = ["Kupon", "Discount", "Cashback", "Free Item"];
const VOUCHER_TYPES = ["discount", "cashback", "free_item"];
const MEMBERSHIP_TYPES = ["Silver", "Gold", "Platinum", "LoffeeFamily"];

const INITIAL_FORM_DATA: Partial<Voucher> = {
  title: "",
  description: "",
  category: "Kupon",
  voucher_type: "discount",
  membership_type: "",
  nominal: undefined,
  point_price: undefined,
  min_transaction: undefined,
  stock: undefined,
  validity_days: 30,
  is_active: true,
  is_flash_sale: false,
  buy_once: false, // NEW: Default buy_once to false
};

export default function VoucherManagementTable() {
  // State Management
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [purchasedVouchers, setPurchasedVouchers] = useState<PurchasedVoucher[]>([]);
  const [filteredVouchers, setFilteredVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<Voucher | null>(null);
  const [formData, setFormData] = useState<Partial<Voucher>>(INITIAL_FORM_DATA);
    const { user: authUser, logout } = useAuth();
    const [activeTab, setActiveTab] = useState<'shop' | 'purchased'>(
    authUser?.admin_role === "Kasir" ? "purchased" : "shop"
  );
  // NEW: State untuk fitur gunakan voucher
  const [showUseVoucherModal, setShowUseVoucherModal] = useState(false);
  const [selectedPurchasedVoucher, setSelectedPurchasedVoucher] = useState<PurchasedVoucher | null>(null);
  const [useVoucherLoading, setUseVoucherLoading] = useState(false);
  
  // Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterMembership, setFilterMembership] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Helper Functions
  const handleNumberChange = (field: string, value: string) => {
    const numValue = value === '' ? undefined : parseInt(value) || 0;
    setFormData(prev => ({ ...prev, [field]: numValue }));
  };

  const getNumberDisplayValue = (value: number | undefined | null): string => {
    if (value === undefined || value === null) {
      return '';
    }
    return value.toString();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getInitials = (text: string) => {
    return text
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getBadgeStyle = (type: string, value: string | boolean | number) => {
    const styles = {
      membership: {
        Silver: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
        Gold: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
        Platinum: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
        'Loffee Family': 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
      },
      category: {
        Kupon: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
        Discount: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
        Cashback: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
        'Free Item': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300',
      },
      status: {
        true: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
        false: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
        unused: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
        used: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
        expired: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
      }
    };

    const key = String(value);
    const styleGroup = styles[type as keyof typeof styles] as Record<string, string> | undefined;
    return styleGroup?.[key] || 'bg-gray-100 text-gray-800';
  };

const calculateStats = (): VoucherStats => {
  return {
    total: vouchers.length,
    active: vouchers.filter(v => v.is_active).length,
    inactive: vouchers.filter(v => !v.is_active).length,
    flash: vouchers.filter(v => v.is_flash_sale).length,
    lowStock: vouchers.filter(v => v.stock > 0 && v.stock <= 10).length,
    unlimitedStock: 0, // REMOVED: karena tidak ada unlimited stock lagi
  };
};

  // NEW: Helper function untuk cek apakah voucher bisa digunakan
  const isVoucherUsable = (voucher: PurchasedVoucher): boolean => {
    if (voucher.status !== 'unused') return false;
    
    const now = new Date();
    const expiredDate = new Date(voucher.expired_date);
    return expiredDate > now;
  };

  // Effects
  useEffect(() => {
    loadData();
  }, [activeTab]);

  useEffect(() => {
    applyFilters();
  }, [vouchers, searchTerm, filterCategory, filterType, filterMembership, filterStatus]);

  // API Functions
  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'shop') {
        await loadVoucherShop();
      } else {
        await loadPurchasedVouchers();
      }
    } catch (error) {
      console.error("Error loading data:", error);
      alert("Gagal memuat data. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const loadVoucherShop = async () => {
    try {
      const response = await axios.get<{ success: boolean; data: Voucher[]; message?: string }>(
        `${API_BASE_URL}/shop`
      );

      if (response.data.success) {
        const kupons = response.data.data;
        const filterKupons = kupons.filter((e) => e.target_uid === null);
        setVouchers(filterKupons || []);
      } else {
        console.error('Failed to load Kupon Shop:', response.data.message);
        setVouchers([]);
      }
    } catch (error) {
      console.error('Error loading Kupon Shop:', error);
      setVouchers([]);
    }
  };

  const loadPurchasedVouchers = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/shop/purchases`);
      if (response.data.success) {
        setPurchasedVouchers(response.data.data || []);
      } else {
        console.error("Failed to load purchased vouchers:", response.data.message);
        setPurchasedVouchers([]);
      }
    } catch (error) {
      console.error("Error loading purchased vouchers:", error);
      setPurchasedVouchers([]);
    }
  };

  // NEW: Function untuk menggunakan voucher
  const handleUseVoucher = async (voucher: PurchasedVoucher) => {
    setSelectedPurchasedVoucher(voucher);
    setShowUseVoucherModal(true);
  };

  const confirmUseVoucher = async () => {
    if (!selectedPurchasedVoucher) return;

    setUseVoucherLoading(true);
    try {
      console.log('userid', selectedPurchasedVoucher);
      
      const response = await axios.post(`${API_BASE_URL}/shop/purchases/use`, {
        voucher_code: selectedPurchasedVoucher.voucher_code,
        firebase_uid: selectedPurchasedVoucher.firebase_uid,
        order_id: `ORDER-${Date.now()}`
      });

      if (response.data) {
        alert(`Voucher berhasil digunakan!\n\nKode: ${selectedPurchasedVoucher.voucher_code}\nDiskon: ${formatCurrency(selectedPurchasedVoucher.nominal)}`);
        
        // Refresh data dan tutup modal
        await loadPurchasedVouchers();
        setShowUseVoucherModal(false);
        setSelectedPurchasedVoucher(null);
      } else {
        throw new Error(response.data.message || 'Gagal menggunakan voucher');
      }
    } catch (error: any) {
      console.error('Error using voucher:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Gagal menggunakan voucher';
      alert(`Error: ${errorMessage}`);
    } finally {
      setUseVoucherLoading(false);
    }
  };

  const closeUseVoucherModal = () => {
    setShowUseVoucherModal(false);
    setSelectedPurchasedVoucher(null);
  };

  // Filter Functions
  const applyFilters = () => {
    let filtered = [...vouchers];

    if (searchTerm) {
      filtered = filtered.filter(voucher =>
        voucher.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        voucher.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterCategory) {
      filtered = filtered.filter(voucher => voucher.category === filterCategory);
    }

    if (filterType) {
      filtered = filtered.filter(voucher => voucher.voucher_type === filterType);
    }

    if (filterMembership) {
      filtered = filtered.filter(voucher => voucher.membership_type === filterMembership);
    }

    if (filterStatus) {
      filtered = filtered.filter(voucher => {
        switch (filterStatus) {
          case 'active': return voucher.is_active;
          case 'inactive': return !voucher.is_active;
          case 'flash': return voucher.is_flash_sale;
          default: return true;
        }
      });
    }

    filtered.sort((a, b) => 
      new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime()
    );

    setFilteredVouchers(filtered);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setFilterCategory("");
    setFilterType("");
    setFilterMembership("");
    setFilterStatus("");
  };

  // CRUD Operations
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.description || !formData.nominal || !formData.point_price) {
      alert("Mohon lengkapi semua field yang wajib diisi");
      return;
    }

     // NEW: Validasi stok
  if (!formData.stock || formData.stock <= 0) {
    alert("Stok harus lebih dari 0");
    return;
  }

    setLoading(true);
    try {
      const dataToSend = {
        ...formData,
        membership_type: formData.membership_type,
        nominal: formData.nominal || 0,
        point_price: formData.point_price || 0,
        min_transaction: formData.min_transaction || 0,
        stock: formData.stock === undefined ? 1 : formData.stock, // Allow -1 for unlimited
        stock_quantity: formData.stock === undefined ? 1 : formData.stock,
        buy_once: formData.buy_once || false, // NEW: Include buy_once
        updated_at: new Date().toISOString(),
      };

      if (selectedVoucher) {
        const response = await axios.put(`${API_BASE_URL}/shop/admin/${selectedVoucher.id}`, dataToSend);
        
        if (response.data.success) {
          alert("Voucher berhasil diupdate!");
          await loadData();
          closeModal();
        } else {
          throw new Error(response.data.message || 'Gagal mengupdate voucher');
        }
      } else {
        const response = await axios.post(`${API_BASE_URL}/shop/admin/create`, {
          ...dataToSend,
          buy_once: formData.buy_once || false, // NEW: Include buy_once for create
          created_at: new Date().toISOString(),
        });
        
        if (response.data.success) {
          alert("Voucher berhasil ditambahkan!");
          await loadData();
          closeModal();
        } else {
          throw new Error(response.data.message || 'Gagal membuat voucher');
        }
      }
    } catch (error: any) {
      console.error("Error saving voucher:", error);
      alert(error.response?.data?.message || error.message || "Error menyimpan voucher");
    } finally {
      setLoading(false);
    }
  };

  const deleteVoucher = async (id: string) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus voucher ini?")) {
      setLoading(true);
      try {
        const response = await axios.delete(`${API_BASE_URL}/shop/admin/${id}`);
        
        if (response.data.success) {
          alert("Voucher berhasil dihapus!");
          await loadData();
        } else {
          throw new Error(response.data.message || 'Gagal menghapus voucher');
        }
      } catch (error: any) {
        console.error("Error deleting voucher:", error);
        alert(error.response?.data?.message || error.message || "Error menghapus voucher");
      } finally {
        setLoading(false);
      }
    }
  };

  const toggleVoucherStatus = async (voucher: Voucher) => {
    setLoading(true);
    try {
      const response = await axios.put(`${API_BASE_URL}/shop/admin/${voucher.id}`, {
        is_active: !voucher.is_active,
        updated_at: new Date().toISOString()
      });
      
      if (response.data.success) {
        alert(`Voucher berhasil ${voucher.is_active ? 'dinonaktifkan' : 'diaktifkan'}!`);
        await loadData();
      } else {
        throw new Error(response.data.message || 'Gagal mengubah status voucher');
      }
    } catch (error: any) {
      console.error("Error toggling voucher status:", error);
      alert(error.response?.data?.message || error.message || "Error mengubah status voucher");
    } finally {
      setLoading(false);
    }
  };

  // Modal Functions
  const openAddModal = () => {
    setSelectedVoucher(null);
    setFormData({ ...INITIAL_FORM_DATA });
    setShowModal(true);
  };

  const openEditModal = (voucher: Voucher) => {
    setSelectedVoucher(voucher);
    setFormData(voucher);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedVoucher(null);
    setFormData({ ...INITIAL_FORM_DATA });
  };

  // Export Function
  const exportData = () => {
    try {
      const dataToExport = activeTab === 'shop' ? filteredVouchers : purchasedVouchers;
      const data = {
        [activeTab === 'shop' ? 'voucher_shop' : 'purchased_vouchers']: dataToExport,
        exported_at: new Date().toISOString(),
        total_count: dataToExport.length,
        filters: { searchTerm, filterCategory, filterType, filterMembership, filterStatus }
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voucher_${activeTab}_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      
      alert('Data berhasil diekspor!');
    } catch (error) {
      alert('Error mengekspor data: ' + (error as Error).message);
    }
  };

  // Component Renders
  const Badge = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  );

  const StatCard = ({ title, value, icon, color }: {
    title: string;
    value: number;
    icon: string;
    color: string;
  }) => (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-400">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
        <div className={`w-12 h-12 ${color} rounded-lg flex items-center justify-center`}>
          <i className={`fas fa-${icon} text-gray-600 dark:text-gray-400`}></i>
        </div>
      </div>
    </div>
  );

  const ActionButtons = ({ voucher }: { voucher: Voucher }) => (
    <div className="flex gap-2">
      <button
        onClick={() => openEditModal(voucher)}
        className="px-3 py-1 text-xs font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
        disabled={loading}
      >
        <i className="fas fa-edit mr-1"></i>
        Edit
      </button>
      
      <button
        onClick={() => toggleVoucherStatus(voucher)}
        className={`px-3 py-1 text-xs font-medium rounded-md ${
          voucher.is_active 
            ? 'text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400'
            : 'text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400'
        }`}
        disabled={loading}
      >
        <i className={`fas fa-${voucher.is_active ? 'toggle-off' : 'toggle-on'} mr-1`}></i>
        {voucher.is_active ? 'Nonaktifkan' : 'Aktifkan'}
      </button>
      
      <button
        onClick={() => deleteVoucher(voucher.id)}
        className="px-3 py-1 text-xs font-medium rounded-md text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400"
        disabled={loading}
      >
        <i className="fas fa-trash mr-1"></i>
        Hapus
      </button>
    </div>
  );

  // NEW: Action buttons untuk purchased vouchers
  const PurchasedVoucherActionButtons = ({ voucher }: { voucher: PurchasedVoucher }) => {
    const canUse = isVoucherUsable(voucher);
    
    return (
      <div className="flex gap-2">
        {canUse ? (
          <button
            onClick={() => handleUseVoucher(voucher)}
            className="px-3 py-1 text-xs font-medium rounded-md text-white bg-green-600 hover:bg-green-700"
            disabled={useVoucherLoading}
          >
            <i className="fas fa-check mr-1"></i>
            Gunakan
          </button>
        ) : (
          <span className="px-3 py-1 text-xs font-medium text-gray-500">
            {voucher.status === 'used' ? 'Sudah Digunakan' : 
             voucher.status === 'expired' ? 'Kadaluarsa' : 
             new Date(voucher.expired_date) <= new Date() ? 'Kadaluarsa' : 'Tidak Aktif'}
          </span>
        )}
        
        <button
          onClick={() => {
            navigator.clipboard.writeText(voucher.voucher_code);
            alert('Kode voucher berhasil disalin!');
          }}
          className="px-3 py-1 text-xs font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100"
        >
          <i className="fas fa-copy mr-1"></i>
          Salin Kode
        </button>
      </div>
    );
  };

  const stats = calculateStats();

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Kupon Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Kelola kupon dan monitor kupon yang telah dibeli pengguna
        </p>
      </div>

      {/* Tab Navigation */}

      <div className="mb-6">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="-mb-px flex space-x-8">
              {authUser?.admin_role !== "Kasir" && (
   <button
              onClick={() => setActiveTab('shop')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'shop'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-store mr-2"></i>
              Kupon Shop ({vouchers.length})
            </button>
              )}
         
            <button
              onClick={() => setActiveTab('purchased')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'purchased'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-receipt mr-2"></i>
              Kupon Terbeli ({purchasedVouchers.length})
            </button>
          </nav>
        </div>
      </div>

      {/* Stats Cards */}
      {activeTab === 'shop' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <StatCard title="Total Kupon" value={stats.total} icon="ticket-alt" color="bg-blue-100" />
          <StatCard title="Aktif" value={stats.active} icon="check-circle" color="bg-green-100" />
          <StatCard title="Nonaktif" value={stats.inactive} icon="pause-circle" color="bg-red-100" />
          <StatCard title="Flash Sales" value={stats.flash} icon="bolt" color="bg-orange-100" />
        </div>
      )}


      {/* Action Bar */}

  
      <div className="flex flex-col lg:flex-row gap-4 mb-6">
        <div className="flex gap-3">
          {activeTab === 'shop' && (
                  authUser?.admin_role !== "Kasir" &&
     <button
              onClick={openAddModal}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
              disabled={loading}
            >
              <i className="fas fa-plus"></i>
              Tambah Kupon
            </button>

                  
       
          )}
          
          <button
            onClick={loadData}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center gap-2"
            disabled={loading}
          >
            <i className={`fas fa-sync-alt ${loading ? 'animate-spin' : ''}`}></i>
            Refresh
          </button>
        </div>

        <input
          type="text"
          placeholder={`Cari ${activeTab === 'shop' ? 'Kupon Shop' : 'voucher terbeli'}...`}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />
      </div>

      {/* Filters - hanya untuk shop tab */}
      {activeTab === 'shop' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          >
            <option value="">Semua Kategori</option>
            {VOUCHER_CATEGORIES.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          >
            <option value="">Semua Tipe</option>
            {VOUCHER_TYPES.map(type => (
              <option key={type} value={type}>{type.replace('_', ' ')}</option>
            ))}
          </select>

          <select
            value={filterMembership}
            onChange={(e) => setFilterMembership(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          >
            <option value="">Semua Member</option>
            {MEMBERSHIP_TYPES.map(membership => (
              <option key={membership} value={membership}>{membership}</option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
           <option value="inactive">Nonaktif</option>
           <option value="flash">Flash Sale</option>
         </select>
         
         <button
           onClick={clearFilters}
           className="px-3 py-2 text-sm text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
         >
           Clear Filter
         </button>
         
         <div className="text-sm text-gray-600 dark:text-gray-400 flex items-center">
           Menampilkan {activeTab === 'shop' ? filteredVouchers.length : purchasedVouchers.length} data
         </div>
       </div>
     )}

     {/* Table */}
     <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
       <div className="max-w-full overflow-x-auto">
         <table className="w-full">
           <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
             <tr>
               <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                 {activeTab === 'shop' ? 'Kupon Shop' : 'Info Voucher'}
               </th>
               <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                 Nominal
               </th>
               {activeTab === 'shop' ? (
                 <>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Harga Point
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Stok
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Status
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Tanggal
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Actions
                   </th>
                 </>
               ) : (
                 <>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Kode Voucher
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     User ID
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Status
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Tanggal
                   </th>
                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                     Actions
                   </th>
                 </>
               )}
             </tr>
           </thead>
           <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
             {loading && (activeTab === 'shop' ? filteredVouchers.length === 0 : purchasedVouchers.length === 0) ? (
               <tr>
                 <td colSpan={activeTab === 'shop' ? 7 : 7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                   <div className="flex items-center justify-center">
                     <i className="fas fa-spinner fa-spin mr-2"></i>
                     Loading data...
                   </div>
                 </td>
               </tr>
             ) : activeTab === 'shop' ? (
               filteredVouchers.length === 0 ? (
                 <tr>
                   <td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                     {vouchers.length === 0 ? 'Tidak ada Kupon Shop' : 'Tidak ada voucher yang sesuai filter'}
                   </td>
                 </tr>
               ) : (
                 filteredVouchers.map((voucher) => (
                   <tr key={voucher.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                     <td className="px-6 py-4">
                       <div className="flex items-center gap-3">
                         <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                           {getInitials(voucher.title)}
                         </div>
                         <div>
                           <div className="text-sm font-medium text-gray-900 dark:text-white">
                             {voucher.title}
                             {voucher.is_flash_sale && (
                               <Badge className="ml-2 bg-orange-100 text-orange-800 animate-pulse">
                                 FLASH
                               </Badge>
                             )}
                             {voucher.buy_once && (
                               <Badge className="ml-2 bg-yellow-100 text-yellow-800">
                                 BUY ONCE
                               </Badge>
                             )}
                           </div>
                           <div className="text-sm text-gray-500 dark:text-gray-400 max-w-xs truncate">
                             {voucher.description}
                           </div>
                           <div className="flex gap-2 mt-1">
                             <Badge className={getBadgeStyle('category', voucher.category)}>
                               {voucher.category}
                             </Badge>
                             {voucher.membership_type && (
                               <Badge className={getBadgeStyle('membership', voucher.membership_type)}>
                                 {voucher.membership_type}
                               </Badge>
                             )}
                           </div>
                         </div>
                       </div>
                     </td>
                     <td className="px-6 py-4">
                       <div className="text-sm font-medium text-gray-900 dark:text-white">
                         {formatCurrency(voucher.nominal)}
                       </div>
                       {voucher.min_transaction > 0 && (
                         <div className="text-xs text-gray-500 dark:text-gray-400">
                           Min. {formatCurrency(voucher.min_transaction)}
                         </div>
                       )}
                     </td>
                     <td className="px-6 py-4">
                       <div className="text-sm font-medium text-gray-900 dark:text-white">
                         {voucher.is_flash_sale && voucher.flash_sale_price ? (
                           <div>
                             <span className="line-through text-gray-400">{voucher.point_price} pts</span>
                             <br />
                             <span className="text-orange-600">{voucher.flash_sale_price} pts</span>
                           </div>
                         ) : (
                           `${voucher.point_price} pts`
                         )}
                       </div>
                     </td>
                     <td className="px-6 py-4">
                   <td className="px-6 py-4">
  <Badge className={voucher.stock <= 10 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}>
    {voucher.stock}
  </Badge>
</td>
                     </td>
                     <td className="px-6 py-4">
                       <Badge className={getBadgeStyle('status', voucher.is_active)}>
                         {voucher.is_active ? 'Aktif' : 'Nonaktif'}
                       </Badge>
                     </td>
                     <td className="px-6 py-4">
                       <div className="text-sm text-gray-500 dark:text-gray-400">
                         Dibuat: {formatDate(voucher.created_at || '')}
                       </div>
                       {voucher.updated_at && voucher.updated_at !== voucher.created_at && (
                         <div className="text-xs text-gray-400">
                           Update: {formatDate(voucher.updated_at)}
                         </div>
                       )}
                     </td>
                     <td className="px-6 py-4">
                      {authUser?.admin_role !== "Kasir" &&
                       <ActionButtons voucher={voucher} />
                      
                      }
                     </td>
                   </tr>
                 ))
               )
             ) : (
               // Purchased Vouchers Table
               purchasedVouchers
                 .filter(voucher => 
                   !searchTerm || 
                   voucher.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                   voucher.voucher_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                   voucher.firebase_uid?.toLowerCase().includes(searchTerm.toLowerCase())
                 )
                 .length === 0 ? (
                 <tr>
                   <td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                     {purchasedVouchers.length === 0 ? 'Tidak ada voucher terbeli' : 'Tidak ada voucher yang sesuai pencarian'}
                   </td>
                 </tr>
               ) : (
                 purchasedVouchers
                   .filter(voucher => 
                     !searchTerm || 
                     voucher.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     voucher.voucher_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     voucher.firebase_uid?.toLowerCase().includes(searchTerm.toLowerCase())
                   )
                   .map((voucher) => (
                     <tr key={voucher.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                       <td className="px-6 py-4">
                         <div className="flex items-center gap-3">
                           <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                             {getInitials(voucher.title)}
                           </div>
                           <div>
                             <div className="text-sm font-medium text-gray-900 dark:text-white">
                               {voucher.title}
                             </div>
                             <Badge className={getBadgeStyle('category', voucher.category)}>
                               {voucher.category}
                             </Badge>
                           </div>
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm font-medium text-gray-900 dark:text-white">
                           {formatCurrency(voucher.nominal)}
                         </div>
                         {voucher.min_transaction && voucher.min_transaction > 0 && (
                           <div className="text-xs text-gray-500 dark:text-gray-400">
                             Min. {formatCurrency(voucher.min_transaction)}
                           </div>
                         )}
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm font-mono font-medium text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                           {voucher.voucher_code}
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm text-gray-900 dark:text-white font-mono">
                           {voucher.firebase_uid}
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <Badge className={getBadgeStyle('status', voucher.status)}>
                           {voucher.status === 'unused' ? 'Belum Digunakan' : 
                            voucher.status === 'used' ? 'Sudah Digunakan' : 
                            voucher.status === 'expired' ? 'Kadaluarsa' : voucher.status}
                         </Badge>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm text-gray-500 dark:text-gray-400">
                           <div>Beli: {formatDate(voucher.purchase_date)}</div>
                           <div>Exp: {formatDate(voucher.expired_date)}</div>
                           {voucher.used_date && (
                             <div>Pakai: {formatDate(voucher.used_date)}</div>
                           )}
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <PurchasedVoucherActionButtons voucher={voucher} />
                       </td>
                     </tr>
                   ))
               )
             )}
           </tbody>
         </table>
       </div>
     </div>

     {/* Modal for Add/Edit Voucher */}
     {showModal && (
       <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
         <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-4xl max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
           <div className="flex justify-between items-center mb-4">
             <h2 className="text-lg font-bold text-gray-900 dark:text-white">
               {selectedVoucher ? 'Edit Kupon' : 'Tambah Kupon Baru'}
             </h2>
             <button
               onClick={closeModal}
               className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
               disabled={loading}
             >
               <i className="fas fa-times"></i>
             </button>
           </div>
           
           <form onSubmit={handleSubmit} className="space-y-4">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               {/* Basic Information */}
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Judul Voucher <span className="text-red-500">*</span>
                 </label>
                 <input
                   type="text"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.title || ''}
                   onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                   placeholder="Diskon 20% Kopi"
                   required
                   disabled={loading}
                 />
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Kategori <span className="text-red-500">*</span>
                 </label>
                 <select
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.category || ''}
                   onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                   required
                   disabled={loading}
                 >
                   {VOUCHER_CATEGORIES.map(category => (
                     <option key={category} value={category}>{category}</option>
                   ))}
                 </select>
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Tipe Voucher <span className="text-red-500">*</span>
                 </label>
                 <select
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.voucher_type || ''}
                   onChange={(e) => setFormData({ ...formData, voucher_type: e.target.value })}
                   required
                   disabled={loading}
                 >
                   {VOUCHER_TYPES.map(type => (
                     <option key={type} value={type}>{type.replace('_', ' ')}</option>
                   ))}
                 </select>
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Tipe Membership
                 </label>
                 <select
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.membership_type || ''}
                   onChange={(e) => setFormData({ ...formData, membership_type: e.target.value })}
                   disabled={loading}
                 >
                   <option value="">Semua Member</option>
                   {MEMBERSHIP_TYPES.map(membership => (
                     <option key={membership} value={membership}>{membership}</option>
                   ))}
                 </select>
               </div>
               
               {/* Pricing */}
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Nominal (IDR) <span className="text-red-500">*</span>
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={getNumberDisplayValue(formData.nominal)}
                   onChange={(e) => handleNumberChange('nominal', e.target.value)}
                   placeholder="50000"
                   min="0"
                   required
                   disabled={loading}
                 />
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Harga Point <span className="text-red-500">*</span>
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={getNumberDisplayValue(formData.point_price)}
                   onChange={(e) => handleNumberChange('point_price', e.target.value)}
                   placeholder="100"
                   min="0"
                   required
                   disabled={loading}
                 />
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Min. Transaksi
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={getNumberDisplayValue(formData.min_transaction)}
                   onChange={(e) => handleNumberChange('min_transaction', e.target.value)}
                   placeholder="0"
                   min="0"
                   disabled={loading}
                 />
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Stok
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={getNumberDisplayValue(formData.stock)}
                   onChange={(e) => handleNumberChange('stock', e.target.value)}
                   placeholder="Isi harus lebih dari 0"
                   min="1"
                   disabled={loading}
                 />
                
               </div>

               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Validity Days
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.validity_days || 30}
                   onChange={(e) => setFormData({ ...formData, validity_days: parseInt(e.target.value) || 30 })}
                   placeholder="30"
                   min="1"
                   disabled={loading}
                 />
               </div>

               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Image URL
                 </label>
                 <input
                   type="url"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.image_url || ''}
                   onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                   placeholder="https://example.com/image.jpg"
                   disabled={loading}
                 />
               </div>
             </div>
             
             <div>
               <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                 Deskripsi <span className="text-red-500">*</span>
               </label>
               <textarea
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                 rows={3}
                 value={formData.description || ''}
                 onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                 placeholder="Jelaskan detail voucher"
                 required
                 disabled={loading}
               />
             </div>

             <div>
               <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                 Syarat & Ketentuan
               </label>
               <textarea
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                 rows={2}
                 value={formData.terms_conditions || ''}
                 onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })}
                 placeholder="Masukkan syarat dan ketentuan"
                 disabled={loading}
               />
             </div>
             
             {/* Additional Options */}
             <div className="border-t pt-4">
               <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Pengaturan Tambahan</h3>
               
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div className="flex items-center gap-2">
                   <input
                     type="checkbox"
                     id="buy_once"
                     checked={formData.buy_once || false}
                     onChange={(e) => setFormData({ ...formData, buy_once: e.target.checked })}
                     disabled={loading}
                   />
                   <label htmlFor="buy_once" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                     Buy Once (Hanya bisa dibeli sekali per user)
                   </label>
                 </div>
                 
                 <div className="flex items-center gap-2">
                   <input
                     type="checkbox"
                     id="is_active"
                     checked={formData.is_active || false}
                     onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                     disabled={loading}
                   />
                   <label htmlFor="is_active" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                     Aktif
                   </label>
                 </div>
               </div>
             </div>
             
             {/* Flash Sale Section */}
             <div className="border-t pt-4">
               <div className="flex items-center gap-2 mb-4">
                 <input
                   type="checkbox"
                   id="is_flash_sale"
                   checked={formData.is_flash_sale || false}
                   onChange={(e) => setFormData({ ...formData, is_flash_sale: e.target.checked })}
                   disabled={loading}
                 />
                 <label htmlFor="is_flash_sale" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                   Flash Sale
                 </label>
               </div>
               
               {formData.is_flash_sale && (
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                   <div>
                     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                       Harga Flash Sale
                     </label>
                     <input
                       type="number"
                       className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                       value={getNumberDisplayValue(formData.flash_sale_price)}
                       onChange={(e) => handleNumberChange('flash_sale_price', e.target.value)}
                       placeholder="80"
                       min="0"
                       disabled={loading}
                     />
                   </div>
                   
                   <div>
                     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                       Mulai
                     </label>
                     <input
                       type="datetime-local"
                       className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                       value={formData.flash_sale_start || ''}
                       onChange={(e) => setFormData({ ...formData, flash_sale_start: e.target.value })}
                       disabled={loading}
                     />
                   </div>
                   
                   <div>
                     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                       Selesai
                     </label>
                     <input
                       type="datetime-local"
                       className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                       value={formData.flash_sale_end || ''}
                       onChange={(e) => setFormData({ ...formData, flash_sale_end: e.target.value })}
                       disabled={loading}
                     />
                   </div>
                 </div>
               )}
             </div>
             
             <div className="flex justify-end gap-3 mt-6">
               <button
                 type="button"
                 onClick={closeModal}
                 className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300"
                 disabled={loading}
               >
                 Batal
               </button>
               <button
                 type="submit"
                 className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 flex items-center gap-2"
                 disabled={loading}
               >
                 {loading && <i className="fas fa-spinner fa-spin"></i>}
                 {selectedVoucher ? 'Update' : 'Simpan'} Kupon
               </button>
             </div>
           </form>
         </div>
       </div>
     )}

     {/* Modal for Use Voucher */}
     {showUseVoucherModal && selectedPurchasedVoucher && (
       <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
         <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md dark:bg-gray-800">
           <div className="flex justify-between items-center mb-4">
             <h2 className="text-lg font-bold text-gray-900 dark:text-white">
               Konfirmasi Penggunaan Voucher
             </h2>
             <button
               onClick={closeUseVoucherModal}
               className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
               disabled={useVoucherLoading}
             >
               <i className="fas fa-times"></i>
             </button>
           </div>
           
           <div className="space-y-4">
             <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
               <h3 className="font-medium text-gray-900 dark:text-white mb-2">
                 {selectedPurchasedVoucher.title}
               </h3>
               <div className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                 <div>
                   <span className="font-medium">Kode Voucher:</span> 
                   <span className="font-mono ml-2">{selectedPurchasedVoucher.voucher_code}</span>
                 </div>
                 <div>
                   <span className="font-medium">Nominal:</span> 
                   <span className="ml-2 text-green-600 font-semibold">
                     {formatCurrency(selectedPurchasedVoucher.nominal)}
                   </span>
                 </div>
                 <div>
                   <span className="font-medium">Berlaku hingga:</span> 
                   <span className="ml-2">{formatDate(selectedPurchasedVoucher.expired_date)}</span>
                 </div>
                 {selectedPurchasedVoucher.min_transaction && selectedPurchasedVoucher.min_transaction > 0 && (
                   <div>
                     <span className="font-medium">Min. Transaksi:</span> 
                     <span className="ml-2">{formatCurrency(selectedPurchasedVoucher.min_transaction)}</span>
                   </div>
                 )}
                 {selectedPurchasedVoucher.terms_conditions && (
                   <div>
                     <span className="font-medium">Syarat & Ketentuan:</span>
                     <p className="ml-2 mt-1 text-xs">{selectedPurchasedVoucher.terms_conditions}</p>
                   </div>
                 )}
               </div>
             </div>
             
             <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-3 rounded-lg">
               <div className="flex items-start gap-2">
                 <i className="fas fa-exclamation-triangle text-yellow-600 dark:text-yellow-500 mt-0.5"></i>
                 <div className="text-sm text-yellow-800 dark:text-yellow-200">
                   <p className="font-medium mb-1">Perhatian!</p>
                   <p>Voucher yang sudah digunakan tidak dapat dibatalkan atau dikembalikan.</p>
                 </div>
               </div>
             </div>
             
             <div className="flex justify-end gap-3 mt-6">
               <button
                 type="button"
                 onClick={closeUseVoucherModal}
                 className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300"
                 disabled={useVoucherLoading}
               >
                 Batal
               </button>
               <button
                 onClick={confirmUseVoucher}
                 className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 flex items-center gap-2"
                 disabled={useVoucherLoading}
               >
                 {useVoucherLoading && <i className="fas fa-spinner fa-spin"></i>}
                 <i className="fas fa-check"></i>
                 Ya, Gunakan Voucher
               </button>
             </div>
           </div>
         </div>
       </div>
     )}
   </div>
 );
}