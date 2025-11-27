import React, { useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";

// Types
interface Kupon {
  id: string;
  price: number;
  title: string;
  description: string;
  category: string;
  voucher_type: string;
  membership_type: string;
  nominal: number;
  point_price: number;
  min_transaction: number;
  stock_quantity: number;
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
}

interface PurchasedKupon {
  id: string;
  user_id: string;
  voucher_code: string;
  title: string;
  nominal: number;
  status: string;
  purchase_date: string;
  expired_date: string;
  used_date?: string;
  category: string;
}

interface KuponStats {
  total: number;
  active: number;
  inactive: number;
  flash: number;
  lowStock: number;
}

// Constants
const API_BASE_URL = "https://api.loffee.id/api";
const KUPON_CATEGORIES = ["Makanan", "Minuman", "Snack", "Discount", "Dessert", "Review"];
const VOUCHER_TYPES = ["discount", "cashback", "free_item"];
const MEMBERSHIP_TYPES = ["SemuaMember","LoffeeFamily", "Silver", "Gold", "Platinum"];

const INITIAL_FORM_DATA: Partial<Kupon> = {
  title: "",
  description: "",
  category: "Discount",
  voucher_type: "discount",
  membership_type: "Silver",
  nominal: undefined,
  point_price: 0,
  price: 0,
  min_transaction: 0,
  stock_quantity: 1, // CHANGED: dari 0 ke 1
  validity_days: 30,
  is_active: true,
  is_flash_sale: false,
  buy_once: false, // NEW: Default buy_once to false
};

export default function KuponManagementTable() {
  // State Management
  const [kupons, setKupons] = useState<Kupon[]>([]);
  const [purchasedKupons, setPurchasedKupons] = useState<PurchasedKupon[]>([]);
  const [filteredKupons, setFilteredKupons] = useState<Kupon[]>([]);
  const [loading, setLoading] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [selectedKupon, setSelectedKupon] = useState<Kupon | null>(null);
  const [formData, setFormData] = useState<Partial<Kupon>>(INITIAL_FORM_DATA);
  const [selectedVoucherCode, setSelectedVoucherCode] = useState<string | null>(null);
  // Filter State
      const { user: authUser, logout } = useAuth();
  
      const [activeTab, setActiveTab] = useState<'shop' | 'purchased'>(
  authUser?.admin_role === "Kasir" ? "purchased" : "shop"
);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterMembership, setFilterMembership] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Effects
  useEffect(() => {
    loadData();
  }, [activeTab]);

  useEffect(() => {
    applyFilters();
  }, [kupons, searchTerm, filterCategory, filterMembership, filterStatus]);

  // ===================================
  // API FUNCTIONS
  // ===================================

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'shop') {
        await loadVoucherShops();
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

  const loadVoucherShops = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/voucher-shops`);
      if (response.data.status === 'success') {
   
        setKupons(response.data.data || []);
      } else {
        setKupons([]);
      }
    } catch (error) {
      console.error("Error loading voucher shops:", error);
      setKupons([]);
    }
  };

  const loadPurchasedVouchers = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/purchased-vouchers`);
      if (response.data.status === 'success') {
        setPurchasedKupons(response.data.data || []);
      } else {
        setPurchasedKupons([]);
      }
    } catch (error) {
      console.error("Error loading purchased vouchers:", error);
      setPurchasedKupons([]);
    }
  };

  // ===================================
  // FILTER FUNCTIONS
  // ===================================

  const handleVoucherUse = async (voucher_code: string) => {
    const user_id = prompt("Masukkan User ID untuk penggunaan voucher ini:");
    if (!user_id) return;

    const order_id = `ORDER-${Date.now()}`;

    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/purchased-vouchers/use`, {
        voucher_code,
        user_id,
        order_id
      });

      if (response.data.status === 'success') {
        alert("Voucher berhasil digunakan!");
        loadPurchasedVouchers();
      } else {
        alert(response.data.message || "Gagal menggunakan voucher");
      }
    } catch (error: any) {
      console.error("Error using voucher:", error);
      alert(error.response?.data?.message || "Gagal menggunakan voucher");
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...kupons];

    if (searchTerm) {
      filtered = filtered.filter(kupon =>
        kupon.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        kupon.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterCategory) {
      filtered = filtered.filter(kupon => kupon.category === filterCategory);
    }

    if (filterMembership) {
      filtered = filtered.filter(kupon => kupon.membership_type === filterMembership);
    }

    if (filterStatus) {
      filtered = filtered.filter(kupon => {
        switch (filterStatus) {
          case 'active': return kupon.is_active;
          case 'inactive': return !kupon.is_active;
          case 'flash': return kupon.is_flash_sale;
          default: return true;
        }
      });
    }

    filtered.sort((a, b) => 
      new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime()
    );

    setFilteredKupons(filtered);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setFilterCategory("");
    setFilterMembership("");
    setFilterStatus("");
  };

  // ===================================
  // UTILITY FUNCTIONS
  // ===================================

  const calculateStats = (): KuponStats => {
    return {
      total: kupons.length,
      active: kupons.filter(v => v.is_active).length,
      inactive: kupons.filter(v => !v.is_active).length,
      flash: kupons.filter(v => v.is_flash_sale).length,
      lowStock: kupons.filter(v => v.stock_quantity > 0 && v.stock_quantity <= 10).length,
      // REMOVED: unlimitedStock karena tidak ada lagi sistem unlimited
    };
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
        SemuaMember: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
        Bronze: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
        Silver: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
        Gold: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
        Platinum: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
      },
      category: {
        Makanan: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
        'Minuman': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
        Discount: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
        'Dessert': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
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

  // ===================================
  // CRUD OPERATIONS
  // ===================================

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.description || !formData.nominal) {
      alert("Mohon lengkapi semua field yang wajib diisi");
      return;
    }

    // NEW: Validasi stok
    if (!formData.stock_quantity || formData.stock_quantity <= 0) {
      alert("Stok harus lebih dari 0");
      return;
    }

    setLoading(true);
    try {
      const url = selectedKupon 
        ? `${API_BASE_URL}/voucher-shops/${selectedKupon.id}`
        : `${API_BASE_URL}/voucher-shops`;
      
      const method = selectedKupon ? 'put' : 'post';
      
      const response = await axios[method](url, {
        ...formData,
        point_price: formData.point_price || 0,
        stock_quantity: formData.stock_quantity || 1, // CHANGED: default ke 1
        buy_once: formData.buy_once || false, // NEW: Include buy_once
        [selectedKupon ? 'updated_at' : 'created_at']: new Date().toISOString(),
        ...(selectedKupon ? {} : { created_at: new Date().toISOString() })
      });
      
      if (response.data.status === 'success') {
        alert(`Kupon berhasil ${selectedKupon ? 'diupdate' : 'ditambahkan'}!`);
        await loadData();
        closeModal();
      } else {
        throw new Error(response.data.message || 'Gagal menyimpan kupon');
      }
    } catch (error: any) {
      console.error("Error saving kupon:", error);
      alert(error.response?.data?.message || error.message || "Error menyimpan kupon");
    } finally {
      setLoading(false);
    }
  };

  const deleteKupon = async (id: string) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus kupon ini?")) {
      setLoading(true);
      try {
        const response = await axios.delete(`${API_BASE_URL}/voucher-shops/${id}`);
        
        if (response.data.status === 'success') {
          alert("Kupon berhasil dihapus!");
          await loadData();
        } else {
          throw new Error(response.data.message || 'Gagal menghapus kupon');
        }
      } catch (error: any) {
        console.error("Error deleting kupon:", error);
        alert(error.response?.data?.message || error.message || "Error menghapus kupon");
      } finally {
        setLoading(false);
      }
    }
  };

  const toggleKuponStatus = async (kupon: Kupon) => {
    setLoading(true);
    try {
      const response = await axios.patch(`${API_BASE_URL}/voucher-shops/${kupon.id}/toggle-status`);
      
      if (response.data.status === 'success') {
        alert(`Kupon berhasil ${kupon.is_active ? 'dinonaktifkan' : 'diaktifkan'}!`);
        await loadData();
      } else {
        throw new Error(response.data.message || 'Gagal mengubah status kupon');
      }
    } catch (error: any) {
      console.error("Error toggling kupon status:", error);
      alert(error.response?.data?.message || error.message || "Error mengubah status kupon");
    } finally {
      setLoading(false);
    }
  };

  // ===================================
  // MODAL FUNCTIONS
  // ===================================

  const openAddModal = () => {
    setSelectedKupon(null);
    setFormData(INITIAL_FORM_DATA);
    setShowModal(true);
  };

  const openEditModal = (kupon: Kupon) => {
    setSelectedKupon(kupon);
    setFormData(kupon);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedKupon(null);
    setFormData(INITIAL_FORM_DATA);
  };

  // ===================================
  // EXPORT FUNCTION
  // ===================================

  const exportData = () => {
    try {
      const dataToExport = activeTab === 'shop' ? filteredKupons : purchasedKupons;
      const data = {
        [activeTab === 'shop' ? 'kupon_shops' : 'purchased_kupons']: dataToExport,
        exported_at: new Date().toISOString(),
        total_count: dataToExport.length,
        filters: { searchTerm, filterCategory, filterMembership, filterStatus }
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kupon_${activeTab}_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      
      alert('Data berhasil diekspor!');
    } catch (error) {
      alert('Error mengekspor data: ' + (error as Error).message);
    }
  };

  // ===================================
  // UTILITY FUNCTIONS FOR INPUT HANDLING
  // ===================================

  const handleNominalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanedValue = value === '' ? '' : value.replace(/^0+/, '') || '0';
    const numericValue = cleanedValue === '' ? undefined : parseInt(cleanedValue);
    setFormData({ ...formData, nominal: numericValue });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanedValue = value === '' ? '' : value.replace(/^0+/, '') || '0';
    const numericValue = cleanedValue === '' ? undefined : parseInt(cleanedValue);
    setFormData({ ...formData, price: numericValue });
  };

  const handlePointPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanedValue = value === '' ? '0' : value.replace(/^0+/, '') || '0';
    const numericValue = parseInt(cleanedValue);
    setFormData({ ...formData, point_price: numericValue });
  };

  // NEW: Handle stock quantity change with validation
  const handleStockChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 1;
    const stockValue = Math.max(1, value); // Ensure minimum 1
    setFormData({ ...formData, stock_quantity: stockValue });
  };

  // ===================================
  // COMPONENT RENDERS
  // ===================================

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

  const FilterSection = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
      <select
        value={filterCategory}
        onChange={(e) => setFilterCategory(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
      >
        <option value="">Semua Kategori</option>
        {KUPON_CATEGORIES.map(category => (
          <option key={category} value={category}>{category}</option>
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
        Menampilkan {activeTab === 'shop' ? filteredKupons.length : purchasedKupons.length} data
      </div>
    </div>
  );

  const ActionButtons = ({ kupon }: { kupon: Kupon }) => (
    <div className="flex gap-2">
      <button
        onClick={() => openEditModal(kupon)}
        className="px-3 py-1 text-xs font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
        disabled={loading}
      >
        <i className="fas fa-edit mr-1"></i>
        Edit
      </button>
      
      <button
        onClick={() => toggleKuponStatus(kupon)}
        className={`px-3 py-1 text-xs font-medium rounded-md ${
          kupon.is_active 
            ? 'text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400'
            : 'text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400'
        }`}
        disabled={loading}
      >
        <i className={`fas fa-${kupon.is_active ? 'toggle-off' : 'toggle-on'} mr-1`}></i>
        {kupon.is_active ? 'Nonaktifkan' : 'Aktifkan'}
      </button>
      
      <button
        onClick={() => deleteKupon(kupon.id)}
        className="px-3 py-1 text-xs font-medium rounded-md text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400"
        disabled={loading}
      >
        <i className="fas fa-trash mr-1"></i>
        Hapus
      </button>
    </div>
  );

  // Calculate stats
  const stats = calculateStats();

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Voucher Management System
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Kelola voucher dan monitor voucher yang telah dibeli pengguna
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
        Voucher Shop ({kupons.length})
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
              Voucher Terbeli ({purchasedKupons.length})
            </button>
          </nav>
        </div>
      </div>

      {/* Stats Cards - Only for shop tab */}
      {activeTab === 'shop' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard title="Total Voucher" value={stats.total} icon="ticket-alt" color="bg-blue-100" />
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
              Tambah Voucher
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
          placeholder={`Cari ${activeTab === 'shop' ? 'Voucher Shop' : 'kupon terbeli'}...`}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />
      </div>

      {/* Filters - Only for shop tab */}
      {activeTab === 'shop' && <FilterSection />}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  {activeTab === 'shop' ? 'Voucher Shop' : 'Info Kupon'}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Nominal
                </th>
               
                {activeTab === 'shop' ? (
                  <>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Harga Voucher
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
                    <th
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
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
                 </>
               )}
             </tr>
           </thead>
           <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
             {loading && (activeTab === 'shop' ? filteredKupons.length === 0 : purchasedKupons.length === 0) ? (
               <tr>
                 <td colSpan={activeTab === 'shop' ? 8 : 6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                   <div className="flex items-center justify-center">
                     <i className="fas fa-spinner fa-spin mr-2"></i>
                     Loading data...
                   </div>
                 </td>
               </tr>
             ) : activeTab === 'shop' ? (
               filteredKupons.length === 0 ? (
                 <tr>
                   <td colSpan={8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                     {kupons.length === 0 ? 'Tidak ada Voucher Shop' : 'Tidak ada kupon yang sesuai filter'}
                   </td>
                 </tr>
               ) : (
                 filteredKupons.map((kupon) => (
                   <tr key={kupon.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                     <td className="px-6 py-4">
                       <div className="flex items-center gap-3">
                         <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                           {getInitials(kupon.title)}
                         </div>
                         <div>
                           <div className="text-sm font-medium text-gray-900 dark:text-white">
                             {kupon.title}
                             {kupon.is_flash_sale && (
                               <Badge className="ml-2 bg-orange-100 text-orange-800 animate-pulse">
                                 FLASH
                               </Badge>
                             )}
                             {kupon.buy_once && (
                               <Badge className="ml-2 bg-yellow-100 text-yellow-800">
                                 BUY ONCE
                               </Badge>
                             )}
                           </div>
                           <div className="text-sm text-gray-500 dark:text-gray-400 max-w-xs truncate">
                             {kupon.description}
                           </div>
                           <div className="flex gap-2 mt-1">
                             <Badge className={getBadgeStyle('membership', kupon.membership_type)}>
                               {kupon.membership_type}
                             </Badge>
                           </div>
                         </div>
                       </div>
                     </td>
                     <td className="px-6 py-4">
                       <div className="text-sm font-medium text-gray-900 dark:text-white">
                         {formatCurrency(kupon.nominal)}
                       </div>
                       {kupon.min_transaction > 0 && (
                         <div className="text-xs text-gray-500 dark:text-gray-400">
                           Min. {formatCurrency(kupon.min_transaction)}
                         </div>
                       )}
                     </td>
                   
                     <td className="px-6 py-4">
                       <div className="text-sm font-medium text-gray-900 dark:text-white">
                         {kupon.is_flash_sale && kupon.flash_sale_price ? (
                           <div>
                             <span className="line-through text-gray-400">{kupon.point_price} pts</span>
                             <br />
                             <span className="text-orange-600">{kupon.flash_sale_price} pts</span>
                           </div>
                         ) : (
                           `${kupon.point_price}`
                         )}
                       </div>
                     </td>
                     <td className="px-6 py-4">
                       <Badge className={kupon.stock_quantity <= 10 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}>
                         {kupon.stock_quantity}
                       </Badge>
                     </td>
                     <td className="px-6 py-4">
                       <Badge className={getBadgeStyle('status', kupon.is_active)}>
                         {kupon.is_active ? 'Aktif' : 'Nonaktif'}
                       </Badge>
                     </td>
                     <td className="px-6 py-4">
                       <div className="text-sm text-gray-500 dark:text-gray-400">
                         Dibuat: {formatDate(kupon.created_at || '')}
                       </div>
                       {kupon.updated_at && kupon.updated_at !== kupon.created_at && (
                         <div className="text-xs text-gray-400">
                           Update: {formatDate(kupon.updated_at)}
                         </div>
                       )}
                     </td>
                     <td className="px-6 py-4">
                      {authUser?.admin_role !== "Kasir" &&
                       <ActionButtons kupon={kupon} />
                      
                      }
                     </td>
                   </tr>
                 ))
               )
             ) : (
               // Purchased Kupons Table
               purchasedKupons
                 .filter(kupon => 
                   !searchTerm || 
                   kupon.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                   kupon.voucher_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                   kupon.user_id?.toLowerCase().includes(searchTerm.toLowerCase())
                 )
                 .length === 0 ? (
                 <tr>
                   <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                     {purchasedKupons.length === 0 ? 'Tidak ada kupon terbeli' : 'Tidak ada kupon yang sesuai pencarian'}
                   </td>
                 </tr>
               ) : (
                 purchasedKupons
                   .filter(kupon => 
                     !searchTerm || 
                     kupon.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     kupon.voucher_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     kupon.user_id?.toLowerCase().includes(searchTerm.toLowerCase())
                   )
                   .map((kupon) => (
                     <tr key={kupon.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                       <td className="px-6 py-4">
                         <div className="flex items-center gap-3">
                           <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                             {getInitials(kupon.title)}
                           </div>
                           <div>
                             <div className="text-sm font-medium text-gray-900 dark:text-white">
                               {kupon.title}
                             </div>
                           </div>
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm font-medium text-gray-900 dark:text-white">
                           {formatCurrency(kupon.nominal)}
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm font-mono font-medium text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                           {kupon.voucher_code}
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-sm text-gray-900 dark:text-white font-mono">
                           {kupon.user_id}
                         </div>
                       </td>
                       <td className="px-6 py-4">
                         <Badge className={getBadgeStyle('status', kupon.status)}>
                           {kupon.status === 'unused' ? 'Belum Digunakan' : 
                            kupon.status === 'used' ? 'Sudah Digunakan' : 
                            kupon.status === 'expired' ? 'Kadaluarsa' : kupon.status}
                         </Badge>
                       </td>
                       <td className="px-6 py-4">
                         {kupon.status === 'unused' && (
                           <button
                             className="px-3 py-1 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                             onClick={() => handleVoucherUse(kupon.voucher_code)}
                           >
                             Gunakan
                           </button>
                         )}
                         <div className="text-sm text-gray-500 dark:text-gray-400">
                           <div>Beli: {formatDate(kupon.purchase_date)}</div>
                           <div>Exp: {formatDate(kupon.expired_date)}</div>
                           {kupon.used_date && (
                             <div>Pakai: {formatDate(kupon.used_date)}</div>
                           )}
                         </div>
                       </td>
                     </tr>
                   ))
               )
             )}
           </tbody>
         </table>
       </div>
     </div>

     {/* Modal for Add/Edit Kupon */}
     {showModal && (
       <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
         <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-4xl max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
           <div className="flex justify-between items-center mb-4">
             <h2 className="text-lg font-bold text-gray-900 dark:text-white">
               {selectedKupon ? 'Edit Voucher' : 'Tambah Voucher Baru'}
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
                   Judul Kupon <span className="text-red-500">*</span>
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
                   Tipe Membership <span className="text-red-500">*</span>
                 </label>
                 <select
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.membership_type || ''}
                   onChange={(e) => setFormData({ ...formData, membership_type: e.target.value })}
                   required
                   disabled={loading}
                 >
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
                   value={formData.nominal || ''}
                   onChange={handleNominalChange}
                   placeholder="50000"
                   min="1"
                   required
                   disabled={loading}
                 />
               </div>

               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Harga Beli Voucher
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.point_price || 0}
                   onChange={handlePointPriceChange}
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
                   value={formData.min_transaction || 0}
                   onChange={(e) => setFormData({ ...formData, min_transaction: parseInt(e.target.value) || 0 })}
                   placeholder="0"
                   min="0"
                   disabled={loading}
                 />
               </div>
               
               <div>
                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                   Stok <span className="text-red-500">*</span>
                 </label>
                 <input
                   type="number"
                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                   value={formData.stock_quantity || 1}
                   onChange={handleStockChange}
                   placeholder="Masukkan jumlah stok"
                   min="1"
                   required
                   disabled={loading}
                 />
                 <p className="text-xs text-gray-500 mt-1">
                   Masukkan jumlah stok voucher (minimal 1)
                 </p>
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
                 placeholder="Jelaskan detail kupon"
                 required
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
                       value={formData.flash_sale_price || 0}
                       onChange={(e) => setFormData({ ...formData, flash_sale_price: parseInt(e.target.value) || 0 })}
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
                 {selectedKupon ? 'Update' : 'Simpan'} Voucher
               </button>
             </div>
           </form>
         </div>
       </div>
     )}
   </div>
 );
}