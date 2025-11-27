import React, { useEffect, useState } from "react";

// Types
interface BahanBaku {
  id: number;
  nama_bahan: string;
  satuan: string;
  stok_tersedia: number;
  stok_minimum: number;
  harga_per_satuan: number;
  supplier: string;
  kategori: string;
  keterangan?: string;
  tanggal_expired?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface Product {
  id: number;
  namaproduk: string;
  hargaproduk: number;
  jmlstok: number;
  fotoproduk: string;
  jenis_produk: string;
  desc_produk?: string;
}

interface ResepProduk {
  id: number;
  id_produk: number;
  id_bahan_baku: number;
  jumlah_dibutuhkan: number;
  satuan: string;
  keterangan?: string;
  bahan_baku: BahanBaku;
}

interface StokHistory {
  id: number;
  id_bahan_baku: number;
  jenis_transaksi: 'masuk' | 'keluar' | 'adjustment';
  jumlah: number;
  stok_sebelum: number;
  stok_sesudah: number;
  referensi_id?: number;
  referensi_tipe: string;
  keterangan: string;
  created_by: string;
  created_at: string;
}

interface PurchaseOrder {
  id: number;
  nomor_po: string;
  supplier: string;
  tanggal_pembelian: string;
  total_harga: number;
  status: 'pending' | 'received' | 'cancelled';
  keterangan?: string;
  created_by: string;
  created_at: string;
  detail_pembelian: Array<{
    id: number;
    id_bahan_baku: number;
    jumlah: number;
    harga_satuan: number;
    subtotal: number;
    tanggal_expired?: string;
    bahan_baku: BahanBaku;
  }>;
}

interface InventorySummary {
  total_items: number;
  low_stock_items: number;
  out_of_stock_items: number;
  total_value: number;
  categories: Record<string, {
    count: number;
    value: number;
    low_stock: number;
  }>;
}

interface POItem {
  id_bahan_baku: number;
  nama_bahan: string;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
  tanggal_expired?: string;
}

interface RecipeItem {
  id_bahan_baku: number;
  jumlah_dibutuhkan: number;
  satuan: string;
  keterangan: string;
}

// Constants
const API_BASE_URL = "https://api.loffee.id/api";

const INITIAL_BAHAN_FORM: Partial<BahanBaku> = {
  nama_bahan: "",
  satuan: "",
  stok_tersedia: 0,
  stok_minimum: 0,
  harga_per_satuan: 0,
  supplier: "",
  kategori: "",
  keterangan: "",
  tanggal_expired: "",
};

const INITIAL_STOK_FORM = {
  jenis_transaksi: "masuk" as "masuk" | "keluar" | "adjustment",
  jumlah: 0,
  keterangan: "",
  created_by: "admin",
};

const INITIAL_PO_FORM = {
  supplier: "",
  tanggal_pembelian: new Date().toISOString().split('T')[0],
  keterangan: "",
  created_by: "admin",
};

export default function InventoryManagementPage() {
  // State Management
  const [activeTab, setActiveTab] = useState<'bahan-baku' | 'resep' | 'purchase-orders' | 'reports'>('bahan-baku');
  const [bahanBaku, setBahanBaku] = useState<BahanBaku[]>([]);
  const [filteredBahanBaku, setFilteredBahanBaku] = useState<BahanBaku[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [recipes, setRecipes] = useState<Record<number, ResepProduk[]>>({});
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [alerts, setAlerts] = useState<BahanBaku[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  
  // Modal States
  const [showBahanModal, setShowBahanModal] = useState(false);
  const [showStokModal, setShowStokModal] = useState(false);
  const [showPOModal, setShowPOModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  
  // Form States
  const [selectedBahan, setSelectedBahan] = useState<BahanBaku | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [bahanFormData, setBahanFormData] = useState<Partial<BahanBaku>>(INITIAL_BAHAN_FORM);
  const [stokFormData, setStokFormData] = useState(INITIAL_STOK_FORM);
  const [stokHistory, setStokHistory] = useState<StokHistory[]>([]);
  const [poFormData, setPOFormData] = useState(INITIAL_PO_FORM);
  const [poItems, setPOItems] = useState<POItem[]>([]);
  const [recipeItems, setRecipeItems] = useState<RecipeItem[]>([]);
  
  // Filter States
  const [searchTerm, setSearchTerm] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [filterStok, setFilterStok] = useState("");
  const [recipeSearchTerm, setRecipeSearchTerm] = useState("");
  
  // Categories
  const [categories, setCategories] = useState<Array<{name: string; count: number}>>([]);

  // Effects
  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [bahanBaku, searchTerm, filterKategori, filterStok]);

  // ===================================
  // API FUNCTIONS
  // ===================================

  const loadInitialData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadBahanBaku(),
        loadProducts(),
        loadSummary(),
        loadCategories(),
        loadPurchaseOrders(),
        loadAlerts(),
        loadAnalytics()
      ]);
    } catch (error) {
      console.error("Error loading data:", error);
      alert("Gagal memuat data. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const loadBahanBaku = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/bahan-baku?limit=100`);
      if (response.ok) {
        const result = await response.json();
        setBahanBaku(result.data || []);
      }
    } catch (error) {
      console.error("Error loading bahan baku:", error);
      setBahanBaku([]);
    }
  };

  const loadProducts = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/produk`);
      if (response.ok) {
        const data = await response.json();
        setProducts(data || []);
        
        // Load recipes for all products
        const recipePromises = (data || []).map((product: Product) => loadRecipeForProduct(product.id));
        await Promise.all(recipePromises);
      }
    } catch (error) {
      console.error("Error loading products:", error);
      setProducts([]);
    }
  };

  const loadRecipeForProduct = async (productId: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/produk/${productId}/resep`);
      if (response.ok) {
        const result = await response.json();
        setRecipes(prev => ({
          ...prev,
          [productId]: result.data || []
        }));
      }
    } catch (error) {
      console.error(`Error loading recipe for product ${productId}:`, error);
    }
  };

  const loadSummary = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/inventory/summary`);
      if (response.ok) {
        const result = await response.json();
        setSummary(result.data);
      }
    } catch (error) {
      console.error("Error loading summary:", error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/inventory/categories`);
      if (response.ok) {
        const result = await response.json();
        setCategories(result.data || []);
      }
    } catch (error) {
      console.error("Error loading categories:", error);
    }
  };

  const loadPurchaseOrders = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/pembelian-bahan?limit=50`);
      if (response.ok) {
        const result = await response.json();
        setPurchaseOrders(result.data || []);
      }
    } catch (error) {
      console.error("Error loading purchase orders:", error);
    }
  };

  const loadStokHistory = async (id: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/bahan-baku/${id}/riwayat?limit=50`);
      if (response.ok) {
        const result = await response.json();
        setStokHistory(result.data || []);
      }
    } catch (error) {
      console.error("Error loading stock history:", error);
    }
  };

  const loadAlerts = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/inventory/alerts`);
      if (response.ok) {
        const result = await response.json();
        setAlerts(result.data || []);
      }
    } catch (error) {
      console.error("Error loading alerts:", error);
    }
  };

  const loadAnalytics = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/inventory/analytics`);
      if (response.ok) {
        const result = await response.json();
        setAnalytics(result.data);
      }
    } catch (error) {
      console.error("Error loading analytics:", error);
    }
  };

  // ===================================
  // RECIPE FUNCTIONS
  // ===================================

  const saveRecipe = async () => {
    if (!selectedProduct || recipeItems.length === 0) {
      alert("Mohon pilih produk dan tambahkan minimal 1 bahan");
      return;
    }

    setLoading(true);
    try {
      // Save recipe items
      for (const item of recipeItems) {
        const response = await fetch(`${API_BASE_URL}/produk/${selectedProduct.id}/resep`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_bahan_baku: item.id_bahan_baku,
            jumlah_dibutuhkan: item.jumlah_dibutuhkan,
            satuan: item.satuan,
            keterangan: item.keterangan
          }),
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to save recipe item');
        }
      }

      alert("Resep berhasil disimpan!");
      await loadRecipeForProduct(selectedProduct.id);
      closeRecipeModal();
    } catch (error: any) {
      console.error("Error saving recipe:", error);
      alert(error.message || "Error menyimpan resep");
    } finally {
      setLoading(false);
    }
  };

  const deleteRecipeItem = async (recipeId: number) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus bahan ini dari resep?")) {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE_URL}/resep/${recipeId}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          alert("Bahan berhasil dihapus dari resep!");
          if (selectedProduct) {
            await loadRecipeForProduct(selectedProduct.id);
          }
        } else {
          throw new Error('Failed to delete recipe item');
        }
      } catch (error: any) {
        console.error("Error deleting recipe item:", error);
        alert(error.message || "Error menghapus bahan dari resep");
      } finally {
        setLoading(false);
      }
    }
  };

  // ===================================
  // FILTER FUNCTIONS
  // ===================================

  const applyFilters = () => {
    let filtered = [...bahanBaku];

    if (searchTerm) {
      filtered = filtered.filter(item =>
        item.nama_bahan?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.supplier?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.kategori?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterKategori) {
      filtered = filtered.filter(item => item.kategori === filterKategori);
    }

    if (filterStok) {
      filtered = filtered.filter(item => {
        switch (filterStok) {
          case 'out_of_stock': return item.stok_tersedia === 0;
          case 'low_stock': return item.stok_tersedia > 0 && item.stok_tersedia <= item.stok_minimum;
          case 'in_stock': return item.stok_tersedia > item.stok_minimum;
          default: return true;
        }
      });
    }

    filtered.sort((a, b) => a.nama_bahan.localeCompare(b.nama_bahan));
    setFilteredBahanBaku(filtered);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setFilterKategori("");
    setFilterStok("");
  };

  // ===================================
  // UTILITY FUNCTIONS
  // ===================================

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const getInitials = (text: string) => {
    return text
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getStockStatus = (stok: number, minimum: number) => {
    if (stok === 0) return { status: 'Habis', key: 'out_of_stock', color: 'bg-red-100 text-red-800' };
    if (stok <= minimum) return { status: 'Menipis', key: 'low_stock', color: 'bg-yellow-100 text-yellow-800' };
    return { status: 'Tersedia', key: 'in_stock', color: 'bg-green-100 text-green-800' };
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateRecipeCost = (productId: number): number => {
    const productRecipes = recipes[productId] || [];
    return productRecipes.reduce((total, recipe) => {
      return total + (recipe.jumlah_dibutuhkan * recipe.bahan_baku.harga_per_satuan);
    }, 0);
  };

  const canProduceQuantity = (productId: number): number => {
    const productRecipes = recipes[productId] || [];
    if (productRecipes.length === 0) return 0;
    
    return Math.min(...productRecipes.map(recipe => {
      return Math.floor(recipe.bahan_baku.stok_tersedia / recipe.jumlah_dibutuhkan);
    }));
  };

  // ===================================
  // CRUD OPERATIONS
  // ===================================

  const handleBahanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!bahanFormData.nama_bahan || !bahanFormData.satuan || !bahanFormData.kategori) {
      alert("Mohon lengkapi semua field yang wajib diisi");
      return;
    }

    setLoading(true);
    try {
      const url = selectedBahan 
        ? `${API_BASE_URL}/bahan-baku/${selectedBahan.id}`
        : `${API_BASE_URL}/bahan-baku`;
      
      const method = selectedBahan ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bahanFormData),
      });
      
      if (response.ok) {
        alert(selectedBahan ? "Bahan baku berhasil diupdate!" : "Bahan baku berhasil ditambahkan!");
        await loadBahanBaku();
        await loadSummary();
        closeBahanModal();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save');
      }
    } catch (error: any) {
      console.error("Error saving bahan baku:", error);
      alert(error.message || "Error menyimpan bahan baku");
    } finally {
      setLoading(false);
    }
  };

  const handleStokSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedBahan || !stokFormData.jenis_transaksi || stokFormData.jumlah <= 0) {
      alert("Mohon lengkapi semua field");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/bahan-baku/${selectedBahan.id}/stok`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stokFormData),
      });
      
      if (response.ok) {
        alert("Stok berhasil diupdate!");
        await loadBahanBaku();
        await loadSummary();
        closeStokModal();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update stock');
      }
    } catch (error: any) {
      console.error("Error updating stock:", error);
      alert(error.message || "Error mengupdate stok");
    } finally {
      setLoading(false);
    }
  };

  const handlePOSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!poFormData.supplier || !poFormData.tanggal_pembelian || poItems.length === 0) {
      alert("Mohon lengkapi semua field dan tambahkan minimal 1 item");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/pembelian-bahan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...poFormData,
          items: poItems
        }),
      });
      
      if (response.ok) {
        alert("Purchase Order berhasil dibuat!");
        await loadPurchaseOrders();
        closePOModal();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create PO');
      }
    } catch (error: any) {
      console.error("Error creating PO:", error);
      alert(error.message || "Error membuat Purchase Order");
    } finally {
      setLoading(false);
    }
  };

  const deleteBahanBaku = async (id: number) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus bahan baku ini?")) {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE_URL}/bahan-baku/${id}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          alert("Bahan baku berhasil dihapus!");
          await loadBahanBaku();
          await loadSummary();
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to delete');
        }
      } catch (error: any) {
        console.error("Error deleting bahan baku:", error);
        alert(error.message || "Error menghapus bahan baku");
      } finally {
        setLoading(false);
      }
    }
  };

  // ===================================
  // MODAL FUNCTIONS
  // ===================================

  const openAddBahanModal = () => {
    setSelectedBahan(null);
    setBahanFormData(INITIAL_BAHAN_FORM);
    setShowBahanModal(true);
  };

  const openEditBahanModal = (bahan: BahanBaku) => {
    setSelectedBahan(bahan);
    setBahanFormData(bahan);
    setShowBahanModal(true);
  };

  const closeBahanModal = () => {
    setShowBahanModal(false);
    setSelectedBahan(null);
    setBahanFormData(INITIAL_BAHAN_FORM);
  };

  const openStokModal = (bahan: BahanBaku) => {
    setSelectedBahan(bahan);
    setStokFormData(INITIAL_STOK_FORM);
    setShowStokModal(true);
  };

  const closeStokModal = () => {
    setShowStokModal(false);
    setSelectedBahan(null);
    setStokFormData(INITIAL_STOK_FORM);
  };

  const openHistoryModal = async (bahan: BahanBaku) => {
    setSelectedBahan(bahan);
    setShowHistoryModal(true);
    await loadStokHistory(bahan.id);
  };

  const closeHistoryModal = () => {
    setShowHistoryModal(false);
    setSelectedBahan(null);
    setStokHistory([]);
  };

  const openRecipeModal = (product: Product) => {
    setSelectedProduct(product);
    const existingRecipe = recipes[product.id] || [];
    setRecipeItems(existingRecipe.map(r => ({
      id_bahan_baku: r.id_bahan_baku,
      jumlah_dibutuhkan: r.jumlah_dibutuhkan,
      satuan: r.satuan,
      keterangan: r.keterangan || ''
    })));
    setShowRecipeModal(true);
  };

  const closeRecipeModal = () => {
    setShowRecipeModal(false);
    setSelectedProduct(null);
    setRecipeItems([]);
  };

  const closePOModal = () => {
    setShowPOModal(false);
    setPOFormData(INITIAL_PO_FORM);
    setPOItems([]);
  };

  // ===================================
  // COMPONENT RENDERS
  // ===================================

  const Badge = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  );

  const StatCard = ({ title, value, icon, color, subtitle }: {
    title: string;
    value: number | string;
    icon: string;
    color: string;
    subtitle?: string;
  }) => (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-400">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
          {subtitle && <p className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>}
        </div>
        <div className={`w-12 h-12 ${color} rounded-lg flex items-center justify-center`}>
          <i className={`fas fa-${icon} text-gray-600 dark:text-gray-400`}></i>
        </div>
      </div>
    </div>
  );

  const ActionButtons = ({ bahan }: { bahan: BahanBaku }) => (
    <div className="flex gap-2">
      <button
        onClick={() => openEditBahanModal(bahan)}
        className="px-3 py-2 text-sm font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 flex items-center gap-1"
        disabled={loading}
      >
        <i className="fas fa-edit"></i>
        Edit
      </button>
      
      <button
        onClick={() => openStokModal(bahan)}
        className="px-3 py-2 text-sm font-medium rounded-md text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 flex items-center gap-1"
        disabled={loading}
      >
        <i className="fas fa-plus-minus"></i>
        Stok
      </button>

      <button
        onClick={() => openHistoryModal(bahan)}
        className="px-3 py-2 text-sm font-medium rounded-md text-purple-600 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400 flex items-center gap-1"
        disabled={loading}
      >
        <i className="fas fa-history"></i>
        Riwayat
      </button>
      
      <button
        onClick={() => deleteBahanBaku(bahan.id)}
        className="px-3 py-2 text-sm font-medium rounded-md text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 flex items-center gap-1"
        disabled={loading}
      >
        <i className="fas fa-trash"></i>
        Hapus
      </button>
    </div>
  );

  const filteredProducts = products.filter(product =>
    !recipeSearchTerm || 
    product.namaproduk.toLowerCase().includes(recipeSearchTerm.toLowerCase()) ||
    product.jenis_produk.toLowerCase().includes(recipeSearchTerm.toLowerCase())
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Inventory Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Kelola bahan baku, resep produk, stok, dan purchase orders
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="-mb-px flex space-x-8">
            {[
              { key: 'bahan-baku', label: 'Bahan Baku', icon: 'boxes', count: bahanBaku.length },
              { key: 'resep', label: 'Resep Produk', icon: 'utensils', count: products.length },
              { key: 'purchase-orders', label: 'Purchase Orders', icon: 'shopping-cart', count: purchaseOrders.length },
              { key: 'reports', label: 'Reports', icon: 'chart-bar', count: null }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
                }`}
              >
                <i className={`fas fa-${tab.icon} mr-2`}></i>
                {tab.label} {tab.count !== null && `(${tab.count})`}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Stats Cards */}
      {summary && activeTab === 'bahan-baku' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <StatCard 
            title="Total Bahan" 
            value={summary.total_items} 
            icon="boxes" 
            color="bg-blue-100" 
          />
          <StatCard 
            title="Stok Menipis" 
            value={summary.low_stock_items} 
            icon="exclamation-triangle" 
            color="bg-yellow-100" 
          />
          <StatCard 
            title="Habis" 
            value={summary.out_of_stock_items} 
            icon="times-circle" 
            color="bg-red-100" 
          />
          <StatCard 
            title="Total Nilai" 
            value={formatCurrency(summary.total_value)} 
            icon="dollar-sign" 
            color="bg-green-100" 
          />
          <StatCard 
            title="Kategori" 
            value={Object.keys(summary.categories).length} 
            icon="tags" 
            color="bg-purple-100" 
          />
        </div>
      )}

      {/* Content based on active tab */}
      {activeTab === 'bahan-baku' && (
        <>
          {/* Action Bar */}
          <div className="flex flex-col lg:flex-row gap-4 mb-6">
            <div className="flex gap-3">
              <button
                onClick={openAddBahanModal}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
                disabled={loading}
              >
                <i className="fas fa-plus"></i>
                Tambah Bahan Baku
              </button>
              
              <button
                onClick={loadInitialData}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center gap-2"
                disabled={loading}
              >
                <i className={`fas fa-sync-alt ${loading ? 'animate-spin' : ''}`}></i>
                Refresh
              </button>
            </div>

            <input
              type="text"
              placeholder="Cari bahan baku..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              <option value="">Semua Kategori</option>
              {categories.map(cat => (
                <option key={cat.name} value={cat.name}>{cat.name} ({cat.count})</option>
              ))}
            </select>

            <select
              value={filterStok}
              onChange={(e) => setFilterStok(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              <option value="">Semua Stok</option>
              <option value="in_stock">Tersedia</option>
              <option value="low_stock">Stok Menipis</option>
              <option value="out_of_stock">Habis</option>
            </select>
            
            <button
              onClick={clearFilters}
              className="px-3 py-2 text-sm text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Clear Filter
            </button>
            
            <div className="text-sm text-gray-600 dark:text-gray-400 flex items-center">
              Menampilkan {filteredBahanBaku.length} dari {bahanBaku.length} data
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
            <div className="max-w-full overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Bahan Baku
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Stok
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Harga/Satuan
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Supplier
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Kategori
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                  {loading && filteredBahanBaku.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        <div className="flex items-center justify-center">
                          <i className="fas fa-spinner fa-spin mr-2"></i>
                          Loading data...
                        </div>
                      </td>
                    </tr>
                  ) : filteredBahanBaku.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        {bahanBaku.length === 0 ? 'Tidak ada bahan baku' : 'Tidak ada bahan baku yang sesuai filter'}
                      </td>
                    </tr>
                  ) : (
                    filteredBahanBaku.map((bahan) => {
                      const stockStatus = getStockStatus(bahan.stok_tersedia, bahan.stok_minimum);
                      return (
                        <tr key={bahan.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-medium text-sm">
                                {getInitials(bahan.nama_bahan)}
                              </div>
                              <div>
                                <div className="text-sm font-medium text-gray-900 dark:text-white">
                                  {bahan.nama_bahan}
                                </div>
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                  {bahan.satuan}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {bahan.stok_tersedia} {bahan.satuan}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                Min: {bahan.stok_minimum}
                              </div>
                              <Badge className={stockStatus.color}>
                                {stockStatus.status}
                              </Badge>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
                              {formatCurrency(bahan.harga_per_satuan)}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-900 dark:text-white">
                              {bahan.supplier || '-'}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <Badge className="bg-blue-100 text-blue-800">
                              {bahan.kategori}
                            </Badge>
                          </td>
                          <td className="px-6 py-4">
                            <ActionButtons bahan={bahan} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Recipe Tab */}
      {activeTab === 'resep' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Resep Produk</h2>
            <input
              type="text"
              placeholder="Cari produk..."
              value={recipeSearchTerm}
              onChange={(e) => setRecipeSearchTerm(e.target.value)}
              className="max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            />
          </div>

          <div className="grid gap-6">
            {filteredProducts.length === 0 ? (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8 text-center">
                <i className="fas fa-utensils text-4xl text-gray-400 mb-4"></i>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Belum ada produk</h3>
                <p className="text-gray-600 dark:text-gray-400">Tambahkan produk terlebih dahulu di menu Data Produk</p>
              </div>
            ) : (
              filteredProducts.map((product) => {
                const productRecipes = recipes[product.id] || [];
                const recipeCost = calculateRecipeCost(product.id);
                const canProduce = canProduceQuantity(product.id);
                const hasRecipe = productRecipes.length > 0;

                return (
                  <div key={product.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
                          {product.fotoproduk ? (
                            <img 
                              src={product.fotoproduk} 
                              alt={product.namaproduk}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-medium text-lg">
                              {getInitials(product.namaproduk)}
                            </div>
                          )}
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{product.namaproduk}</h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400">{product.jenis_produk}</p>
                          <div className="flex items-center gap-4 mt-1">
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              Harga: {formatCurrency(product.hargaproduk)}
                            </span>
                            <span className="text-sm text-gray-600 dark:text-gray-400">
                              Stok: {product.jmlstok} unit
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={hasRecipe ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                          {hasRecipe ? `${productRecipes.length} Bahan` : 'Belum ada resep'}
                        </Badge>
                        <button
                          onClick={() => openRecipeModal(product)}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
                        >
                          <i className="fas fa-edit"></i>
                          {hasRecipe ? 'Edit Resep' : 'Buat Resep'}
                        </button>
                      </div>
                    </div>

                    {hasRecipe && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <p className="text-xs text-gray-600 dark:text-gray-400">Biaya Resep</p>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">
                              {formatCurrency(recipeCost)}
                            </p>
                          </div>
                          <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                            <p className="text-xs text-gray-600 dark:text-gray-400">Dapat Diproduksi</p>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">
                              {canProduce} unit
                            </p>
                          </div>
                          <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                            <p className="text-xs text-gray-600 dark:text-gray-400">Margin</p>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">
                              {formatCurrency(product.hargaproduk - recipeCost)}
                            </p>
                          </div>
                          <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                            <p className="text-xs text-gray-600 dark:text-gray-400">Margin %</p>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">
                              {recipeCost > 0 ? Math.round(((product.hargaproduk - recipeCost) / product.hargaproduk) * 100) : 0}%
                            </p>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-700">
                              <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Bahan Baku</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Jumlah</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Stok Tersedia</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Biaya</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                              {productRecipes.map((recipe) => (
                                <tr key={recipe.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                  <td className="px-4 py-3">
                                    <div>
                                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                                        {recipe.bahan_baku.nama_bahan}
                                      </span>
                                      <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {recipe.bahan_baku.kategori}
                                      </p>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                    {recipe.jumlah_dibutuhkan} {recipe.satuan}
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                                    {recipe.bahan_baku.stok_tersedia} {recipe.bahan_baku.satuan}
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                    {formatCurrency(recipe.jumlah_dibutuhkan * recipe.bahan_baku.harga_per_satuan)}
                                  </td>
                                  <td className="px-4 py-3">
                                    <Badge className={
                                      recipe.bahan_baku.stok_tersedia >= recipe.jumlah_dibutuhkan
                                        ? 'bg-green-100 text-green-800'
                                        : 'bg-red-100 text-red-800'
                                    }>
                                      {recipe.bahan_baku.stok_tersedia >= recipe.jumlah_dibutuhkan ? 'Cukup' : 'Kurang'}
                                    </Badge>
                                  </td>
                                  <td className="px-4 py-3">
                                    <button
                                      onClick={() => deleteRecipeItem(recipe.id)}
                                      className="text-red-600 hover:text-red-800 text-sm"
                                      disabled={loading}
                                    >
                                      <i className="fas fa-trash mr-1"></i>
                                      Hapus
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Purchase Orders Tab */}
      {activeTab === 'purchase-orders' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Purchase Orders</h2>
            <button
              onClick={() => setShowPOModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
            >
              <i className="fas fa-plus"></i>
              Buat PO Baru
            </button>
          </div>

          <div className="grid gap-4">
            {purchaseOrders.length === 0 ? (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8 text-center">
                <i className="fas fa-shopping-cart text-4xl text-gray-400 mb-4"></i>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Belum ada Purchase Order</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-4">Mulai dengan membuat Purchase Order pertama Anda</p>
                <button
                  onClick={() => setShowPOModal(true)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                >
                  Buat PO Sekarang
                </button>
              </div>
            ) : (
              purchaseOrders.map((po) => (
                <div key={po.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{po.nomor_po}</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Supplier: {po.supplier}</p>
                    </div>
                    <Badge className={
                      po.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      po.status === 'received' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }>
                      {po.status.toUpperCase()}
                    </Badge>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Tanggal</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {new Date(po.tanggal_pembelian).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Total</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {formatCurrency(po.total_harga)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Items</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {po.detail_pembelian?.length || 0} item
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Dibuat</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {formatDate(po.created_at)}
                      </p>
                    </div>
                  </div>

                  {po.status === 'pending' && (
                    <div className="flex gap-2">
                      <button className="px-4 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-2">
                        <i className="fas fa-check"></i>
                        Terima Barang
                      </button>
                      <button className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 flex items-center gap-2">
                        <i className="fas fa-times"></i>
                        Batalkan
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Laporan Inventory</h2>
            <div className="flex gap-2">
              <button
                onClick={loadAnalytics}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
                disabled={loading}
              >
                <i className={`fas fa-sync-alt ${loading ? 'animate-spin' : ''}`}></i>
                Refresh Data
              </button>
              <button
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center gap-2"
              >
                <i className="fas fa-download"></i>
                Export Report
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Stok Alert Card */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Stok Alert</h3>
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-exclamation-triangle text-red-600"></i>
                </div>
              </div>
              <div className="space-y-3">
                {alerts.length === 0 ? (
                  <div className="text-center py-4">
                    <i className="fas fa-check-circle text-3xl text-green-500 mb-2"></i>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Semua stok dalam kondisi baik</p>
                  </div>
                ) : (
                  alerts.slice(0, 5).map(bahan => (
                    <div key={bahan.id} className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-700 last:border-b-0">
                      <div>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">{bahan.nama_bahan}</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{bahan.kategori}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-medium text-red-600">{bahan.stok_tersedia}</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Min: {bahan.stok_minimum}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Category Breakdown Card */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Kategori Breakdown</h3>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-tags text-blue-600"></i>
                </div>
              </div>
              <div className="space-y-3">
                {categories.slice(0, 5).map(cat => (
                  <div key={cat.name} className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-700 last:border-b-0">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{cat.name}</span>
                    <span className="text-sm font-medium text-blue-600">{cat.count} items</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent POs Card */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Recent POs</h3>
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-shopping-cart text-green-600"></i>
                </div>
              </div>
              <div className="space-y-3">
                {purchaseOrders.slice(0, 5).map(po => (
                  <div key={po.id} className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-700 last:border-b-0">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{po.nomor_po}</span>
                    <Badge className={
                      po.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      po.status === 'received' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }>
                      {po.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Analytics Overview */}
          {analytics && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Analytics Overview</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <i className="fas fa-chart-line text-2xl text-blue-600"></i>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{analytics.overview?.total_movements || 0}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Total Movements</p>
                </div>
                
                <div className="text-center">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <i className="fas fa-arrow-up text-2xl text-green-600"></i>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{analytics.movements?.by_type?.masuk || 0}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Stock In</p>
                </div>
                
                <div className="text-center">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <i className="fas fa-arrow-down text-2xl text-red-600"></i>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{analytics.movements?.by_type?.keluar || 0}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Stock Out</p>
                </div>
                
                <div className="text-center">
                  <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <i className="fas fa-adjust text-2xl text-purple-600"></i>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{analytics.movements?.by_type?.adjustment || 0}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Adjustments</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal for Add/Edit Bahan Baku */}
      {showBahanModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {selectedBahan ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
              </h2>
              <button
                onClick={closeBahanModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                disabled={loading}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <form onSubmit={handleBahanSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Nama Bahan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.nama_bahan || ''}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, nama_bahan: e.target.value })}
                    placeholder="Contoh: Tepung Terigu"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Satuan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.satuan || ''}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, satuan: e.target.value })}
                    placeholder="Contoh: kg, pcs, liter"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Kategori <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.kategori || ''}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, kategori: e.target.value })}
                    placeholder="Contoh: Bahan Utama"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Supplier
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.supplier || ''}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, supplier: e.target.value })}
                    placeholder="Nama supplier"
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Stok Tersedia
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.stok_tersedia || 0}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, stok_tersedia: parseInt(e.target.value) || 0 })}
                    min="0"
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Stok Minimum
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.stok_minimum || 0}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, stok_minimum: parseInt(e.target.value) || 0 })}
                    min="0"
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Harga per Satuan (IDR)
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.harga_per_satuan || 0}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, harga_per_satuan: parseInt(e.target.value) || 0 })}
                    min="0"
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Tanggal Expired
                  </label>
                  <input
                    type="date"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={bahanFormData.tanggal_expired || ''}
                    onChange={(e) => setBahanFormData({ ...bahanFormData, tanggal_expired: e.target.value })}
                    disabled={loading}
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Keterangan
                </label>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  rows={3}
                  value={bahanFormData.keterangan || ''}
                  onChange={(e) => setBahanFormData({ ...bahanFormData, keterangan: e.target.value })}
                  placeholder="Keterangan tambahan..."
                  disabled={loading}
                />
              </div>
              
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={closeBahanModal}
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
                  {selectedBahan ? 'Update' : 'Simpan'} Bahan Baku
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Recipe Management */}
      {showRecipeModal && selectedProduct && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Kelola Resep - {selectedProduct.namaproduk}
              </h2>
              <button
                onClick={closeRecipeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                disabled={loading}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-600">
                  {selectedProduct.fotoproduk ? (
                    <img 
                      src={selectedProduct.fotoproduk} 
                      alt={selectedProduct.namaproduk}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-medium">
                      {getInitials(selectedProduct.namaproduk)}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{selectedProduct.namaproduk}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{selectedProduct.jenis_produk}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Harga: {formatCurrency(selectedProduct.hargaproduk)}</p>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-md font-semibold text-gray-900 dark:text-white">Bahan Baku yang Dibutuhkan</h3>
                <button
                  type="button"
                  onClick={() => {
                    setRecipeItems([...recipeItems, {
                      id_bahan_baku: 0,
                      jumlah_dibutuhkan: 1,
                      satuan: '',
                      keterangan: ''
                    }]);
                  }}
                  className="px-3 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-2"
                  disabled={loading}
                >
                  <i className="fas fa-plus"></i>
                  Tambah Bahan
                </button>
              </div>

              {recipeItems.length === 0 ? (
                <div className="text-center py-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
                  <i className="fas fa-utensils text-3xl text-gray-400 mb-2"></i>
                  <p className="text-gray-500 dark:text-gray-400 mb-4">Belum ada bahan dalam resep</p>
                  <button
                    type="button"
                    onClick={() => {
                      setRecipeItems([{
                        id_bahan_baku: 0,
                        jumlah_dibutuhkan: 1,
                        satuan: '',
                        keterangan: ''
                      }]);
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    disabled={loading}
                  >
                    Tambah Bahan Pertama
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {recipeItems.map((item, index) => (
                    <div key={index} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4 bg-gray-50 dark:bg-gray-700">
                      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Bahan Baku
                          </label>
                          <select
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                            value={item.id_bahan_baku}
                            onChange={(e) => {
                              const selectedBahan = bahanBaku.find(b => b.id === parseInt(e.target.value));
                              const updatedItems = [...recipeItems];
                              updatedItems[index] = {
                                ...updatedItems[index],
                                id_bahan_baku: parseInt(e.target.value),
                                satuan: selectedBahan?.satuan || ''
                              };
                              setRecipeItems(updatedItems);
                            }}
                            disabled={loading}
                          >
                            <option value={0}>Pilih Bahan Baku</option>
                            {bahanBaku.map(bahan => (
                              <option key={bahan.id} value={bahan.id}>
                                {bahan.nama_bahan} ({bahan.satuan}) - Stok: {bahan.stok_tersedia}
                              </option>
                            ))}
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Jumlah
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                            value={item.jumlah_dibutuhkan}
                            onChange={(e) => {
                              const updatedItems = [...recipeItems];
                              updatedItems[index] = {
                                ...updatedItems[index],
                                jumlah_dibutuhkan: parseFloat(e.target.value) || 0
                              };
                              setRecipeItems(updatedItems);
                            }}
                            min="0"
                            disabled={loading}
                          />
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Satuan
                          </label>
                          <input
                            type="text"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                            value={item.satuan}
                            onChange={(e) => {
                              const updatedItems = [...recipeItems];
                              updatedItems[index] = {
                                ...updatedItems[index],
                                satuan: e.target.value
                              };
                              setRecipeItems(updatedItems);
                            }}
                            placeholder="kg, pcs, liter"
                            disabled={loading}
                          />
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Keterangan
                          </label>
                          <input
                            type="text"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                            value={item.keterangan}
                            onChange={(e) => {
                              const updatedItems = [...recipeItems];
                              updatedItems[index] = {
                                ...updatedItems[index],
                                keterangan: e.target.value
                              };
                              setRecipeItems(updatedItems);
                            }}
                            placeholder="Opsional"
                            disabled={loading}
                          />
                        </div>
                      </div>
                      
                      <div className="flex justify-end mt-4">
                        <button
                          type="button"
                          onClick={() => {
                            const updatedItems = recipeItems.filter((_, i) => i !== index);
                            setRecipeItems(updatedItems);
                          }}
                          className="px-3 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 flex items-center gap-2"
                          disabled={loading}
                        >
                          <i className="fas fa-trash"></i>
                          Hapus Bahan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Recipe Summary */}
              {recipeItems.length > 0 && (
                <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <h4 className="text-md font-semibold text-gray-900 dark:text-white mb-3">Ringkasan Resep:</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Total Bahan:</span>
                      <span className="font-medium text-gray-900 dark:text-white ml-2">
                        {recipeItems.filter(item => item.id_bahan_baku > 0).length} jenis
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Estimasi Biaya:</span>
                      <span className="font-medium text-gray-900 dark:text-white ml-2">
                        {formatCurrency(
                          recipeItems.reduce((total, item) => {
                            const bahan = bahanBaku.find(b => b.id === item.id_bahan_baku);
                            return total + (bahan ? item.jumlah_dibutuhkan * bahan.harga_per_satuan : 0);
                          }, 0)
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-gray-200 dark:border-gray-600">
              <button
                type="button"
                onClick={closeRecipeModal}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300"
                disabled={loading}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveRecipe}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 flex items-center gap-2"
                disabled={loading || recipeItems.filter(item => item.id_bahan_baku > 0).length === 0}
              >
                {loading && <i className="fas fa-spinner fa-spin"></i>}
                Simpan Resep
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Other existing modals for Stock Update, History, and PO remain the same... */}
      {/* You can include them from the previous version */}

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-40">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 flex items-center gap-3">
            <i className="fas fa-spinner fa-spin text-blue-600"></i>
            <span className="text-gray-900 dark:text-white">Loading...</span>
          </div>
        </div>
      )}
    </div>
  );
}