import React, { useEffect, useState } from "react";

// Types
interface Product {
  id: number;
  namaproduk: string;
  hargaproduk: number;
  jmlstok: number;
  fotoproduk: string;
  jenis_produk: string;
  desc_produk?: string;
}

interface ProductType {
  id: number;
  namajenis: string;
}

interface ProductStats {
  total: number;
  lowStock: number;
  outOfStock: number;
  byType: Record<string, number>;
}

interface Recipe {
  id: number;
  id_produk: number;
  id_bahan_baku: number;
  jumlah_dibutuhkan: number;
  satuan: string;
  keterangan?: string;
  bahan_baku: {
    id: number;
    nama_bahan: string;
    stok_tersedia: number;
    satuan: string;
    kategori: string;
  };
}

interface ProductionCapacity {
  product_name: string;
  can_produce: number;
  ingredients: Array<{
    bahan: string;
    tersedia: number;
    dibutuhkan_per_unit: number;
    satuan: string;
    max_produksi: number;
  }>;
  limiting_factor?: string;
}

// Constants
const API_BASE_URL = "https://api.loffee.id/api";

const INITIAL_FORM_DATA: Partial<Product> = {
  namaproduk: "",
  hargaproduk: 0,
  jmlstok: 0,
  fotoproduk: "",
  jenis_produk: "",
  desc_produk: "",
};

const INITIAL_TYPE_FORM_DATA: Partial<ProductType> = {
  namajenis: "",
};

export default function ProductManagementTable() {
  // State Management
  const [products, setProducts] = useState<Product[]>([]);
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'types'>('products');
  const [showModal, setShowModal] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedProductType, setSelectedProductType] = useState<ProductType | null>(null);
  const [formData, setFormData] = useState<Partial<Product>>(INITIAL_FORM_DATA);
  const [typeFormData, setTypeFormData] = useState<Partial<ProductType>>(INITIAL_TYPE_FORM_DATA);
  
  // Inventory Integration State
  const [productionModal, setProductionModal] = useState(false);
  const [recipeModal, setRecipeModal] = useState(false);
  const [selectedProductForProduction, setSelectedProductForProduction] = useState<Product | null>(null);
  const [productionData, setProductionData] = useState({ quantity: 1, canProduce: 0, capacity: null as ProductionCapacity | null });
  const [recipe, setRecipe] = useState<Recipe[]>([]);
  
  // Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterStock, setFilterStock] = useState("");

  // Effects
  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [products, searchTerm, filterType, filterStock]);

  // ===================================
  // API FUNCTIONS
  // ===================================

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([loadProducts(), loadProductTypes()]);
    } catch (error) {
      console.error("Error loading data:", error);
      alert("Gagal memuat data. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/produk`);
      if (response.ok) {
        const data = await response.json();
        setProducts(data || []);
      } else {
        throw new Error('Failed to load products');
      }
    } catch (error) {
      console.error("Error loading products:", error);
      setProducts([]);
    }
  };

  const loadProductTypes = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/jenisproduk`);
      if (response.ok) {
        const data = await response.json();
        setProductTypes(data || []);
      } else {
        throw new Error('Failed to load product types');
      }
    } catch (error) {
      console.error("Error loading product types:", error);
      setProductTypes([]);
    }
  };

  // ===================================
  // INVENTORY INTEGRATION FUNCTIONS
  // ===================================

  const checkProductionCapacity = async (productId: number): Promise<ProductionCapacity | null> => {
    try {
      const response = await fetch(`${API_BASE_URL}/produk/${productId}/dapat-diproduksi`);
      if (response.ok) {
        const data = await response.json();
        return data.data;
      }
      return null;
    } catch (error) {
      console.error('Error checking production capacity:', error);
      return null;
    }
  };

  const processProduction = async (productId: number, quantity: number) => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/produk/${productId}/produksi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, produced_by: 'admin' })
      });
      
      if (response.ok) {
        const result = await response.json();
        alert(`Berhasil memproduksi ${quantity} unit!`);
        await loadProducts();
        setProductionModal(false);
        return result;
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to process production');
      }
    } catch (error: any) {
      alert('Error: ' + error.message);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const loadRecipe = async (productId: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/produk/${productId}/resep`);
      if (response.ok) {
        const data = await response.json();
        setRecipe(data.data || []);
      }
    } catch (error) {
      console.error('Error loading recipe:', error);
      setRecipe([]);
    }
  };

  const openProductionModal = async (product: Product) => {
    setSelectedProductForProduction(product);
    const capacity = await checkProductionCapacity(product.id);
    setProductionData({ 
      quantity: 1, 
      canProduce: capacity?.can_produce || 0,
      capacity 
    });
    setProductionModal(true);
  };

  const openRecipeModal = async (product: Product) => {
    setSelectedProductForProduction(product);
    await loadRecipe(product.id);
    setRecipeModal(true);
  };

  // ===================================
  // FILTER FUNCTIONS
  // ===================================

  const applyFilters = () => {
    let filtered = [...products];

    if (searchTerm) {
      filtered = filtered.filter(product =>
        product.namaproduk?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        product.desc_produk?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterType) {
      filtered = filtered.filter(product => product.jenis_produk === filterType);
    }

    if (filterStock) {
      filtered = filtered.filter(product => {
        switch (filterStock) {
          case 'out_of_stock': return product.jmlstok === 0;
          case 'low_stock': return product.jmlstok > 0 && product.jmlstok <= 10;
          case 'in_stock': return product.jmlstok > 10;
          default: return true;
        }
      });
    }

    // Sort by name
    filtered.sort((a, b) => a.namaproduk.localeCompare(b.namaproduk));

    setFilteredProducts(filtered);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setFilterType("");
    setFilterStock("");
  };

  // ===================================
  // UTILITY FUNCTIONS
  // ===================================

  const calculateStats = (): ProductStats => {
    const byType: Record<string, number> = {};
    productTypes.forEach(type => {
      byType[type.namajenis] = products.filter(p => p.jenis_produk === type.namajenis).length;
    });

    return {
      total: products.length,
      lowStock: products.filter(p => p.jmlstok > 0 && p.jmlstok <= 10).length,
      outOfStock: products.filter(p => p.jmlstok === 0).length,
      byType,
    };
  };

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

  const getBadgeStyle = (type: string, value: string | number) => {
    const colors = ['bg-blue-100 text-blue-800', 'bg-green-100 text-green-800', 'bg-purple-100 text-purple-800', 'bg-orange-100 text-orange-800', 'bg-pink-100 text-pink-800', 'bg-indigo-100 text-indigo-800'];
    
    if (type === 'product_type') {
      const index = productTypes.findIndex(pt => pt.namajenis === value);
      return colors[index % colors.length] || 'bg-gray-100 text-gray-800';
    }

    const styles = {
      stock: {
        out_of_stock: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
        low_stock: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
        in_stock: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
      }
    };

    const key = String(value);
    const styleGroup = styles[type as keyof typeof styles] as Record<string, string> | undefined;
    return styleGroup?.[key] || 'bg-gray-100 text-gray-800';
  };

  const getStockStatus = (stock: number) => {
    if (stock === 0) return { status: 'Habis', key: 'out_of_stock' };
    if (stock <= 10) return { status: 'Stok Menipis', key: 'low_stock' };
    return { status: 'Tersedia', key: 'in_stock' };
  };

  // ===================================
  // CRUD OPERATIONS - PRODUCTS
  // ===================================

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.namaproduk || !formData.hargaproduk || formData.jmlstok === undefined || !formData.jenis_produk) {
      alert("Mohon lengkapi semua field yang wajib diisi");
      return;
    }

    setLoading(true);
    try {
      const url = selectedProduct 
        ? `${API_BASE_URL}/produk/${selectedProduct.id}`
        : `${API_BASE_URL}/produk`;
      
      const method = selectedProduct ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      if (response.ok) {
        alert(selectedProduct ? "Produk berhasil diupdate!" : "Produk berhasil ditambahkan!");
        await loadProducts();
        closeModal();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save product');
      }
    } catch (error: any) {
      console.error("Error saving product:", error);
      alert(error.message || "Error menyimpan produk");
    } finally {
      setLoading(false);
    }
  };

  const deleteProduct = async (id: number) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus produk ini?")) {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE_URL}/produk/${id}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          alert("Produk berhasil dihapus!");
          await loadProducts();
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to delete product');
        }
      } catch (error: any) {
        console.error("Error deleting product:", error);
        alert(error.message || "Error menghapus produk");
      } finally {
        setLoading(false);
      }
    }
  };

  // ===================================
  // CRUD OPERATIONS - PRODUCT TYPES
  // ===================================

  const handleTypeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!typeFormData.namajenis) {
      alert("Mohon masukkan nama jenis produk");
      return;
    }

    setLoading(true);
    try {
      const url = selectedProductType 
        ? `${API_BASE_URL}/jenisproduk/${selectedProductType.id}`
        : `${API_BASE_URL}/jenisproduk`;
      
      const method = selectedProductType ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(typeFormData),
      });
      
      if (response.ok) {
        alert(selectedProductType ? "Jenis produk berhasil diupdate!" : "Jenis produk berhasil ditambahkan!");
        await loadProductTypes();
        closeTypeModal();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save product type');
      }
    } catch (error: any) {
      console.error("Error saving product type:", error);
      alert(error.message || "Error menyimpan jenis produk");
    } finally {
      setLoading(false);
    }
  };

  const deleteProductType = async (id: number) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus jenis produk ini?")) {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE_URL}/jenisproduk/${id}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          alert("Jenis produk berhasil dihapus!");
          await loadProductTypes();
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to delete product type');
        }
      } catch (error: any) {
        console.error("Error deleting product type:", error);
        alert(error.message || "Error menghapus jenis produk");
      } finally {
        setLoading(false);
      }
    }
  };

  // ===================================
  // MODAL FUNCTIONS
  // ===================================

  const openAddModal = () => {
    setSelectedProduct(null);
    setFormData({...INITIAL_FORM_DATA, jenis_produk: productTypes[0]?.namajenis || ""});
    setShowModal(true);
  };

  const openEditModal = (product: Product) => {
    setSelectedProduct(product);
    setFormData(product);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedProduct(null);
    setFormData(INITIAL_FORM_DATA);
  };

  const openAddTypeModal = () => {
    setSelectedProductType(null);
    setTypeFormData(INITIAL_TYPE_FORM_DATA);
    setShowTypeModal(true);
  };

  const openEditTypeModal = (productType: ProductType) => {
    setSelectedProductType(productType);
    setTypeFormData(productType);
    setShowTypeModal(true);
  };

  const closeTypeModal = () => {
    setShowTypeModal(false);
    setSelectedProductType(null);
    setTypeFormData(INITIAL_TYPE_FORM_DATA);
  };

  // ===================================
  // EXPORT FUNCTION
  // ===================================

  const exportData = () => {
    try {
      const dataToExport = activeTab === 'products' ? filteredProducts : productTypes;
      const data = {
        [activeTab === 'products' ? 'products' : 'product_types']: dataToExport,
        exported_at: new Date().toISOString(),
        total_count: dataToExport.length,
        filters: activeTab === 'products' ? { searchTerm, filterType, filterStock } : { searchTerm }
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeTab}_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      
      alert('Data berhasil diekspor!');
    } catch (error) {
      alert('Error mengekspor data: ' + (error as Error).message);
    }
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
      >
        <option value="">Semua Jenis</option>
        {productTypes.map(type => (
          <option key={type.id} value={type.namajenis}>{type.namajenis}</option>
        ))}
      </select>

      <select
        value={filterStock}
        onChange={(e) => setFilterStock(e.target.value)}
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
        Menampilkan {activeTab === 'products' ? filteredProducts.length : productTypes.length} data
      </div>
    </div>
  );

  const EnhancedActionButtons = ({ product }: { product: Product }) => (
    <div className="flex gap-1 flex-wrap">
      <button
        onClick={() => openEditModal(product)}
        className="px-2 py-1 text-xs font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
        disabled={loading}
      >
        <i className="fas fa-edit mr-1"></i>
        Edit
      </button>
      
      <button
        onClick={() => openRecipeModal(product)}
        className="px-2 py-1 text-xs font-medium rounded-md text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400"
        disabled={loading}
      >
        <i className="fas fa-list mr-1"></i>
        Resep
      </button>
      
      <button
        onClick={() => openProductionModal(product)}
        className="px-2 py-1 text-xs font-medium rounded-md text-purple-600 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400"
        disabled={loading}
      >
        <i className="fas fa-industry mr-1"></i>
        Produksi
      </button>
      
      <button
        onClick={() => deleteProduct(product.id)}
        className="px-2 py-1 text-xs font-medium rounded-md text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400"
        disabled={loading}
      >
        <i className="fas fa-trash mr-1"></i>
        Hapus
      </button>
    </div>
  );

  const ActionButtons = ({ item, type }: { item: Product | ProductType; type: 'product' | 'productType' }) => (
    <div className="flex gap-2">
      <button
        onClick={() => type === 'product' ? openEditModal(item as Product) : openEditTypeModal(item as ProductType)}
        className="px-3 py-1 text-xs font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
        disabled={loading}
      >
        <i className="fas fa-edit mr-1"></i>
        Edit
      </button>
      
      <button
        onClick={() => type === 'product' ? deleteProduct((item as Product).id) : deleteProductType((item as ProductType).id)}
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
          Data Produk
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Kelola produk, jenis produk, resep, dan produksi
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('products')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'products'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-box mr-2"></i>
              Produk ({products.length})
            </button>
            <button
              onClick={() => setActiveTab('types')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'types'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-tags mr-2"></i>
              Jenis Produk ({productTypes.length})
            </button>
          </nav>
        </div>
      </div>

      {/* Stats Cards - Only for products tab */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
          <StatCard title="Total Produk" value={stats.total} icon="box" color="bg-blue-100" />
          <StatCard title="Stok Menipis" value={stats.lowStock} icon="exclamation-triangle" color="bg-yellow-100" />
          <StatCard title="Habis" value={stats.outOfStock} icon="times-circle" color="bg-red-100" />
          {Object.entries(stats.byType).slice(0, 3).map(([type, count], index) => (
            <StatCard 
              key={type} 
              title={type} 
              value={count} 
              icon="tag" 
              color={['bg-green-100', 'bg-purple-100', 'bg-orange-100'][index]} 
            />
          ))}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-col lg:flex-row gap-4 mb-6">
        <div className="flex gap-3">
          <button
            onClick={activeTab === 'products' ? openAddModal : openAddTypeModal}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
            disabled={loading}
          >
            <i className="fas fa-plus"></i>
            {activeTab === 'products' ? 'Tambah Produk' : 'Tambah Jenis'}
          </button>
          
          <button
            onClick={loadData}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center gap-2"
            disabled={loading}
          >
            <i className={`fas fa-sync-alt ${loading ? 'animate-spin' : ''}`}></i>
            Refresh
          </button>
          
          <button
            onClick={exportData}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium flex items-center gap-2"
          >
            <i className="fas fa-download"></i>
            Export
          </button>
        </div>

        <input
          type="text"
          placeholder={`Cari ${activeTab === 'products' ? 'produk' : 'jenis produk'}...`}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />
      </div>

      {/* Filters - Only for products tab */}
      {activeTab === 'products' && <FilterSection />}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
              <tr>
                {activeTab === 'products' ? (
                  <>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Produk
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Harga
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Stok
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Jenis
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Actions
                    </th>
                  </>
                ) : (
                  <>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      ID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Nama Jenis
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Jumlah Produk
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Actions
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
              {loading && (activeTab === 'products' ? filteredProducts.length === 0 : productTypes.length === 0) ? (
                <tr>
                  <td colSpan={activeTab === 'products' ? 5 : 4} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    <div className="flex items-center justify-center">
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Loading data...
                    </div>
                  </td>
                </tr>
              ) : activeTab === 'products' ? (
                filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      {products.length === 0 ? 'Tidak ada produk' : 'Tidak ada produk yang sesuai filter'}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const stockStatus = getStockStatus(product.jmlstok);
                    return (
                      <tr key={product.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
                              {product.fotoproduk ? (
                                <img 
                                  src={product.fotoproduk} 
                                  alt={product.namaproduk}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                    const fallback = target.nextElementSibling as HTMLElement;
                                    if (fallback) fallback.style.display = 'flex';
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full bg-gradient-to-br from-purple-500 to-pink-600 ${product.fotoproduk ? 'hidden' : 'flex'} items-center justify-center text-white font-medium text-sm`}>
                                {getInitials(product.namaproduk)}
                              </div>
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {product.namaproduk}
                              </div>
                              {product.desc_produk && (
                                <div className="text-sm text-gray-500 dark:text-gray-400 max-w-xs truncate">
                                  {product.desc_produk}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {formatCurrency(product.hargaproduk)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
                              {product.jmlstok} unit
                            </div>
                            <Badge className={getBadgeStyle('stock', stockStatus.key)}>
                              {stockStatus.status}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Badge className={getBadgeStyle('product_type', product.jenis_produk)}>
                            {product.jenis_produk}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <EnhancedActionButtons product={product} />
                        </td>
                      </tr>
                    );
                  })
                )
              ) : (
                // Product Types Table
                productTypes
                  .filter(type => 
                    !searchTerm || 
                    type.namajenis?.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      {productTypes.length === 0 ? 'Tidak ada jenis produk' : 'Tidak ada jenis produk yang sesuai pencarian'}
                    </td>
                  </tr>
                ) : (
                  productTypes
                    .filter(type => 
                      !searchTerm || 
                      type.namajenis?.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((productType) => (
                      <tr key={productType.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {productType.id}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                              {getInitials(productType.namajenis)}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {productType.namajenis}
                              </div>
                              <Badge className={getBadgeStyle('product_type', productType.namajenis)}>
                                {productType.namajenis}
                              </Badge>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {stats.byType[productType.namajenis] || 0} produk
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <ActionButtons item={productType} type="productType" />
                        </td>
                      </tr>
                    ))
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for Add/Edit Product */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {selectedProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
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
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Nama Produk <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={formData.namaproduk || ''}
                    onChange={(e) => setFormData({ ...formData, namaproduk: e.target.value })}
                    placeholder="Contoh: Ufo Chickin"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Jenis Produk <span className="text-red-500">*</span>
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={formData.jenis_produk || ''}
                    onChange={(e) => setFormData({ ...formData, jenis_produk: e.target.value })}
                    required
                    disabled={loading}
                  >
                    <option value="">Pilih Jenis Produk</option>
                    {productTypes.map(type => (
                      <option key={type.id} value={type.namajenis}>{type.namajenis}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Harga (IDR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={formData.hargaproduk || 0}
                    onChange={(e) => setFormData({ ...formData, hargaproduk: parseInt(e.target.value) || 0 })}
                    placeholder="25000"
                    min="0"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Jumlah Stok <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={formData.jmlstok || 0}
                    onChange={(e) => setFormData({ ...formData, jmlstok: parseInt(e.target.value) || 0 })}
                    placeholder="80"
                    min="0"
                    required
                    disabled={loading}
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  URL Foto Produk
                </label>
                <input
                  type="url"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={formData.fotoproduk || ''}
                  onChange={(e) => setFormData({ ...formData, fotoproduk: e.target.value })}
                  placeholder="https://example.com/image.jpg"
                  disabled={loading}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Deskripsi Produk
                </label>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  rows={4}
                  value={formData.desc_produk || ''}
                  onChange={(e) => setFormData({ ...formData, desc_produk: e.target.value })}
                  placeholder="Jelaskan detail produk..."
                  disabled={loading}
                />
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
                  {selectedProduct ? 'Update' : 'Simpan'} Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Add/Edit Product Type */}
      {showTypeModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {selectedProductType ? 'Edit Jenis Produk' : 'Tambah Jenis Produk Baru'}
              </h2>
              <button
                onClick={closeTypeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                disabled={loading}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <form onSubmit={handleTypeSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Nama Jenis Produk <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={typeFormData.namajenis || ''}
                  onChange={(e) => setTypeFormData({ ...typeFormData, namajenis: e.target.value })}
                  placeholder="Contoh: Korean Signature"
                  required
                  disabled={loading}
                />
              </div>
              
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={closeTypeModal}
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
                  {selectedProductType ? 'Update' : 'Simpan'} Jenis Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Production */}
      {productionModal && selectedProductForProduction && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-lg dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Produksi {selectedProductForProduction.namaproduk}
              </h2>
              <button
                onClick={() => setProductionModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Stok Saat Ini:</p>
                  <p className="text-lg font-semibold text-gray-900 dark:text-white">
                    {selectedProductForProduction.jmlstok} unit
                  </p>
                </div>
                
                <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Dapat Diproduksi:</p>
                  <p className="text-lg font-semibold text-gray-900 dark:text-white">
                    {productionData.canProduce} unit
                  </p>
                </div>
              </div>

              {productionData.capacity && productionData.capacity.limiting_factor && (
                <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    <i className="fas fa-exclamation-triangle mr-1"></i>
                    Dibatasi oleh: <strong>{productionData.capacity.limiting_factor}</strong>
                  </p>
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Jumlah Produksi
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={productionData.quantity}
                  onChange={(e) => setProductionData({
                    ...productionData,
                    quantity: Math.min(parseInt(e.target.value) || 0, productionData.canProduce)
                  })}
                  min="1"
                  max={productionData.canProduce}
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Maksimal: {productionData.canProduce} unit
                </p>
              </div>

              {productionData.capacity && productionData.capacity.ingredients && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Kebutuhan Bahan Baku:
                  </h4>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {productionData.capacity.ingredients.map((ingredient, index) => (
                      <div key={index} className="flex justify-between items-center text-sm p-2 bg-gray-50 dark:bg-gray-700 rounded">
                        <span className="text-gray-900 dark:text-white">{ingredient.bahan}</span>
                        <span className="text-gray-600 dark:text-gray-400">
                          {(ingredient.dibutuhkan_per_unit * productionData.quantity).toFixed(2)} {ingredient.satuan}
                        </span>
                        <Badge className={
                          ingredient.tersedia >= (ingredient.dibutuhkan_per_unit * productionData.quantity)
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }>
                          {ingredient.tersedia >= (ingredient.dibutuhkan_per_unit * productionData.quantity) ? 'Cukup' : 'Kurang'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  onClick={() => setProductionModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                  disabled={loading}
                >
                  Batal
                </button>
                <button
                  onClick={() => processProduction(selectedProductForProduction.id, productionData.quantity)}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50"
                  disabled={loading || productionData.quantity === 0 || productionData.canProduce === 0}
                >
                  {loading && <i className="fas fa-spinner fa-spin mr-2"></i>}
                  Proses Produksi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Recipe */}
      {recipeModal && selectedProductForProduction && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Resep {selectedProductForProduction.namaproduk}
              </h2>
              <button
                onClick={() => setRecipeModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            {recipe.length === 0 ? (
              <div className="text-center py-8">
                <i className="fas fa-utensils text-4xl text-gray-400 mb-4"></i>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Resep Belum Dibuat
                </h3>
                <p className="text-gray-500 dark:text-gray-400 mb-4">
                  Resep belum dibuat untuk produk ini. Buat resep terlebih dahulu di menu Inventory Management.
                </p>
                <div className="space-y-2">
                  <p className="text-sm text-gray-400">
                    <i className="fas fa-info-circle mr-1"></i>
                    Tanpa resep, produk tidak dapat diproduksi secara otomatis
                  </p>
                  <p className="text-sm text-gray-400">
                    <i className="fas fa-arrow-right mr-1"></i>
                    Buka menu "Inventory Management" → Tab "Bahan Baku" → Klik "Resep"
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Bahan Baku
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Kategori
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Jumlah Dibutuhkan
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Stok Tersedia
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                    {recipe.map((ingredient, index) => (
                      <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                        <td className="px-4 py-4">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {ingredient.bahan_baku.nama_bahan}
                          </div>
                          {ingredient.keterangan && (
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              {ingredient.keterangan}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <Badge className="bg-blue-100 text-blue-800">
                            {ingredient.bahan_baku.kategori}
                          </Badge>
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400">
                          {ingredient.jumlah_dibutuhkan} {ingredient.satuan}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400">
                          {ingredient.bahan_baku.stok_tersedia} {ingredient.bahan_baku.satuan}
                        </td>
                        <td className="px-4 py-4">
                          <Badge className={
                            ingredient.bahan_baku.stok_tersedia >= ingredient.jumlah_dibutuhkan
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }>
                            {ingredient.bahan_baku.stok_tersedia >= ingredient.jumlah_dibutuhkan
                              ? 'Cukup'
                              : 'Kurang'
                            }
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                    Ringkasan Resep:
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Total Bahan:</span>
                      <span className="font-medium text-gray-900 dark:text-white ml-2">
                        {recipe.length} jenis
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Siap Produksi:</span>
                      <span className={`font-medium ml-2 ${
                        recipe.every(r => r.bahan_baku.stok_tersedia >= r.jumlah_dibutuhkan)
                          ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {recipe.every(r => r.bahan_baku.stok_tersedia >= r.jumlah_dibutuhkan) ? 'Ya' : 'Tidak'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex justify-end mt-6">
              <button
                onClick={() => setRecipeModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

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