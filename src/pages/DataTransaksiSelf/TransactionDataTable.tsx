import React, { useEffect, useState } from "react";

// ===================================
// TYPES & INTERFACES
// ===================================

interface ProductItem {
  qty: number;
  id_produk: number;
  hargaproduk: number;
  nama_produk: string;
}

interface Transaction {
  id: number;
  produk: ProductItem[];
  total_qty_produk: number;
  totalharga: number;
  metodeserving: string;
  metodebayar: string;
  statusbayar: boolean;
  created_at: string;
  status_serving: string;
  nomeja: string;
  id_pembayaran: string | null;
  waktu_penyajian: string | null;
}

interface TransactionStats {
  total: number;
  pending: number;
  completed: number;
  cancelled: number;
  totalRevenue: number;
  unpaidCount: number;
  paidCount: number;
  avgServingTime: string;
}

// ===================================
// CONSTANTS
// ===================================

const API_BASE_URL = "https://api.loffee.id/api";
const SERVING_METHODS = ["Dine In", "Take Away", "Delivery"];
const PAYMENT_METHODS = ["Cash", "QRIS", "Transfer Bank", "E-Wallet"];
const SERVING_STATUS = ["pending", "preparing", "ready", "served", "cancelled"];

const INITIAL_FORM_DATA: Partial<Transaction> = {
  statusbayar: false,
  status_serving: "pending",
  metodebayar: "Cash",
  nomeja: "",
  id_pembayaran: null,
  waktu_penyajian: null,
};

// ===================================
// MAIN COMPONENT
// ===================================

export default function TransactionDataTable() {
  // State Management
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [formData, setFormData] = useState<Partial<Transaction>>(INITIAL_FORM_DATA);
  
  // Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [filterServing, setFilterServing] = useState("");
  const [filterPayment, setFilterPayment] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPaymentStatus, setFilterPaymentStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // ===================================
  // EFFECTS
  // ===================================

  useEffect(() => {
    loadTransactions();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [transactions, searchTerm, filterServing, filterPayment, filterStatus, filterPaymentStatus, dateFrom, dateTo]);

  // ===================================
  // API FUNCTIONS
  // ===================================

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/transaksi`);
      if (response.ok) {
        const data = await response.json();
        setTransactions(data || []);
      } else {
        throw new Error('Failed to load transactions');
      }
    } catch (error) {
      console.error("Error loading transactions:", error);
      alert("Gagal memuat data transaksi. Silakan coba lagi.");
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  const updateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTransaction) return;

    setLoading(true);
    try {
      const updateData: any = {
        statusbayar: formData.statusbayar,
        status_serving: formData.status_serving,
        metodebayar: formData.metodebayar,
        nomeja: formData.nomeja,
        id_pembayaran: formData.id_pembayaran,
      };

      if (formData.waktu_penyajian !== undefined) {
        updateData.waktu_penyajian = formData.waktu_penyajian;
      }

      const response = await fetch(`${API_BASE_URL}/transaksi/${selectedTransaction.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });
      
      if (response.ok) {
        alert("Transaksi berhasil diupdate!");
        await loadTransactions();
        closeModal();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update transaction');
      }
    } catch (error: any) {
      console.error("Error updating transaction:", error);
      alert(error.message || "Error mengupdate transaksi");
    } finally {
      setLoading(false);
    }
  };

  const deleteTransaction = async (id: number) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus transaksi ini? Stok produk akan dikembalikan.")) {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE_URL}/transaksi/${id}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          alert("Transaksi berhasil dihapus!");
          await loadTransactions();
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to delete transaction');
        }
      } catch (error: any) {
        console.error("Error deleting transaction:", error);
        alert(error.message || "Error menghapus transaksi");
      } finally {
        setLoading(false);
      }
    }
  };

  // ===================================
  // FILTER FUNCTIONS
  // ===================================

  const applyFilters = () => {
    let filtered = [...transactions];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(transaction =>
        transaction.id.toString().includes(searchTerm) ||
        transaction.nomeja?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        transaction.id_pembayaran?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        transaction.produk.some(product => 
          product.nama_produk.toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }

    // Dropdown filters
    if (filterServing) filtered = filtered.filter(t => t.metodeserving === filterServing);
    if (filterPayment) filtered = filtered.filter(t => t.metodebayar === filterPayment);
    if (filterStatus) filtered = filtered.filter(t => t.status_serving === filterStatus);
    
    if (filterPaymentStatus) {
      filtered = filtered.filter(t => {
        if (filterPaymentStatus === 'paid') return t.statusbayar;
        if (filterPaymentStatus === 'unpaid') return !t.statusbayar;
        return true;
      });
    }

    // Date filter
    if (dateFrom && dateTo) {
      const fromDate = new Date(dateFrom).getTime();
      const toDate = new Date(dateTo).getTime();
      filtered = filtered.filter(t => {
        const transactionDate = new Date(t.created_at).getTime();
        return transactionDate >= fromDate && transactionDate <= toDate;
      });
    }

    // Sort by created_at descending
    filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setFilteredTransactions(filtered);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setFilterServing("");
    setFilterPayment("");
    setFilterStatus("");
    setFilterPaymentStatus("");
    setDateFrom("");
    setDateTo("");
  };

  // ===================================
  // UTILITY FUNCTIONS
  // ===================================

  const calculateStats = (): TransactionStats => {
    const completedWithTime = transactions.filter(t => 
      t.status_serving === 'served' && t.waktu_penyajian && t.waktu_penyajian.includes('menit')
    );
    
    let avgServingTime = "N/A";
    if (completedWithTime.length > 0) {
      const totalMinutes = completedWithTime.reduce((sum, t) => {
        const match = t.waktu_penyajian?.match(/(\d+) menit/);
        return sum + (match ? parseInt(match[1]) : 0);
      }, 0);
      avgServingTime = `${Math.round(totalMinutes / completedWithTime.length)}m`;
    }

    return {
      total: transactions.length,
      pending: transactions.filter(t => t.status_serving === 'pending').length,
      completed: transactions.filter(t => t.status_serving === 'served').length,
      cancelled: transactions.filter(t => t.status_serving === 'cancelled').length,
      totalRevenue: transactions.reduce((sum, t) => sum + t.totalharga, 0),
      unpaidCount: transactions.filter(t => !t.statusbayar).length,
      paidCount: transactions.filter(t => t.statusbayar).length,
      avgServingTime,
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
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getBadgeStyle = (type: string, value: string | boolean) => {
    const styles = {
      serving_method: {
        'Dine In': 'bg-blue-100 text-blue-800',
        'Take Away': 'bg-green-100 text-green-800',
        'Delivery': 'bg-purple-100 text-purple-800',
      },
      payment_method: {
        'Cash': 'bg-gray-100 text-gray-800',
        'QRIS': 'bg-orange-100 text-orange-800',
        'Transfer Bank': 'bg-blue-100 text-blue-800',
        'E-Wallet': 'bg-pink-100 text-pink-800',
      },
      serving_status: {
        pending: 'bg-yellow-100 text-yellow-800',
        preparing: 'bg-blue-100 text-blue-800',
        ready: 'bg-purple-100 text-purple-800',
        served: 'bg-green-100 text-green-800',
        cancelled: 'bg-red-100 text-red-800',
      },
      payment_status: {
        true: 'bg-green-100 text-green-800',
        false: 'bg-red-100 text-red-800',
      }
    };

    const key = String(value);
    const styleGroup = styles[type as keyof typeof styles] as Record<string, string> | undefined;
    return styleGroup?.[key] || 'bg-gray-100 text-gray-800';
  };

  const getStatusIcon = (status: string) => {
    const icons = {
      pending: 'clock',
      preparing: 'utensils',
      ready: 'bell',
      served: 'check-circle',
      cancelled: 'times-circle',
    };
    return icons[status as keyof typeof icons] || 'question-circle';
  };

  // ===================================
  // MODAL FUNCTIONS
  // ===================================

  const openEditModal = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setFormData({
      statusbayar: transaction.statusbayar,
      status_serving: transaction.status_serving,
      metodebayar: transaction.metodebayar,
      nomeja: transaction.nomeja,
      id_pembayaran: transaction.id_pembayaran,
      waktu_penyajian: transaction.waktu_penyajian,
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedTransaction(null);
    setFormData(INITIAL_FORM_DATA);
  };

  // ===================================
  // EXPORT FUNCTION
  // ===================================

  const exportData = () => {
    try {
      const excelData = filteredTransactions.map((transaction, index) => {
        const productList = transaction.produk.map(product => 
          `${product.qty}x ${product.nama_produk} (${formatCurrency(product.hargaproduk)})`
        ).join('; ');

        return {
          'No': index + 1,
          'ID Transaksi': transaction.id,
          'Tanggal & Waktu': formatDate(transaction.created_at),
          'Produk': productList,
          'Total Qty': transaction.total_qty_produk,
          'Total Harga': transaction.totalharga,
          'Total Harga (Formatted)': formatCurrency(transaction.totalharga),
          'Metode Serving': transaction.metodeserving,
          'Metode Pembayaran': transaction.metodebayar,
          'Status Serving': transaction.status_serving,
          'Status Pembayaran': transaction.statusbayar ? 'Sudah Bayar' : 'Belum Bayar',
          'Nomor Meja': transaction.nomeja || '-',
          'ID Pembayaran': transaction.id_pembayaran || '-',
          'Waktu Penyajian': transaction.waktu_penyajian || '-',
        };
      });

      const headers = Object.keys(excelData[0] || {});
      
      let htmlContent = `
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; }
              th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
              th { background-color: #4a90e2; color: white; font-weight: bold; }
              .number { text-align: right; }
            </style>
          </head>
          <body>
            <h2>Data Transaksi Self Order</h2>
            <p>Exported pada: ${new Date().toLocaleString('id-ID')}</p>
            <p>Total transaksi: ${filteredTransactions.length}</p>
            
            <table>
              <thead>
                <tr>${headers.map(header => `<th>${header}</th>`).join('')}</tr>
              </thead>
              <tbody>
                ${excelData.map(row => `
                  <tr>
                    ${headers.map(header => {
                      const value = row[header as keyof typeof row];
                      const isNumber = ['No', 'ID Transaksi', 'Total Qty', 'Total Harga'].includes(header);
                      const cellClass = isNumber ? 'number' : '';
                      return `<td class="${cellClass}">${value}</td>`;
                    }).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
            
            <br><br>
            <h3>Summary</h3>
            <table style="width: 400px;">
              <tr><th>Total Transaksi</th><td class="number">${filteredTransactions.length}</td></tr>
              <tr><th>Total Revenue</th><td class="number">${formatCurrency(filteredTransactions.reduce((sum, t) => sum + t.totalharga, 0))}</td></tr>
              <tr><th>Transaksi Pending</th><td class="number">${filteredTransactions.filter(t => t.status_serving === 'pending').length}</td></tr>
              <tr><th>Transaksi Selesai</th><td class="number">${filteredTransactions.filter(t => t.status_serving === 'served').length}</td></tr>
              <tr><th>Belum Bayar</th><td class="number">${filteredTransactions.filter(t => !t.statusbayar).length}</td></tr>
              <tr><th>Sudah Bayar</th><td class="number">${filteredTransactions.filter(t => t.statusbayar).length}</td></tr>
              <tr><th>Rata-rata Waktu Penyajian</th><td class="number">${calculateStats().avgServingTime}</td></tr>
            </table>
          </body>
        </html>
      `;

      const blob = new Blob([htmlContent], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transaksi_self_order_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      
      alert(`Data berhasil diekspor ke Excel! Total ${filteredTransactions.length} transaksi`);
    } catch (error) {
      console.error('Export error:', error);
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

  const StatCard = ({ title, value, icon, color, subtitle }: {
    title: string;
    value: number | string;
    icon: string;
    color: string;
    subtitle?: string;
  }) => (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
        </div>
        <div className={`w-12 h-12 ${color} rounded-lg flex items-center justify-center`}>
          <i className={`fas fa-${icon} text-gray-600`}></i>
        </div>
      </div>
    </div>
  );

  const FilterSection = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-4 mb-6">
      <select
        value={filterServing}
        onChange={(e) => setFilterServing(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
      >
        <option value="">Semua Metode Serving</option>
        {SERVING_METHODS.map(method => (
          <option key={method} value={method}>{method}</option>
        ))}
      </select>

      <select
        value={filterPayment}
        onChange={(e) => setFilterPayment(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
      >
        <option value="">Semua Metode Bayar</option>
        {PAYMENT_METHODS.map(method => (
          <option key={method} value={method}>{method}</option>
        ))}
      </select>

      <select
        value={filterStatus}
        onChange={(e) => setFilterStatus(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
      >
        <option value="">Semua Status</option>
        {SERVING_STATUS.map(status => (
          <option key={status} value={status}>{status}</option>
        ))}
      </select>

      <select
        value={filterPaymentStatus}
        onChange={(e) => setFilterPaymentStatus(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
      >
        <option value="">Status Bayar</option>
        <option value="paid">Sudah Bayar</option>
        <option value="unpaid">Belum Bayar</option>
      </select>

      <input
        type="date"
        value={dateFrom}
        onChange={(e) => setDateFrom(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        placeholder="Dari Tanggal"
      />

      <input
        type="date"
        value={dateTo}
        onChange={(e) => setDateTo(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        placeholder="Sampai Tanggal"
      />
      
      <button
        onClick={clearFilters}
        className="px-3 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
      >
        Clear Filter
      </button>
    </div>
  );

  const ActionButtons = ({ transaction }: { transaction: Transaction }) => (
    <div className="flex gap-2">
      <button
        onClick={() => openEditModal(transaction)}
        className="px-3 py-1 text-xs font-medium rounded-md text-blue-600 bg-blue-50 hover:bg-blue-100"
        disabled={loading}
      >
        <i className="fas fa-edit mr-1"></i>
        Edit
      </button>
      
      <button
        onClick={() => deleteTransaction(transaction.id)}
        className="px-3 py-1 text-xs font-medium rounded-md text-red-600 bg-red-50 hover:bg-red-100"
        disabled={loading}
      >
        <i className="fas fa-trash mr-1"></i>
        Hapus
      </button>
    </div>
  );

  // Calculate stats
  const stats = calculateStats();

  // ===================================
  // MAIN RENDER
  // ===================================

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Data Transaksi Self Order
        </h1>
        <p className="text-gray-600">
          Kelola dan monitor transaksi self order dari pelanggan
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-4 mb-6">
        <StatCard title="Total Transaksi" value={stats.total} icon="receipt" color="bg-blue-100" />
        <StatCard title="Pending" value={stats.pending} icon="clock" color="bg-yellow-100" />
        <StatCard title="Selesai" value={stats.completed} icon="check-circle" color="bg-green-100" />
        <StatCard title="Dibatalkan" value={stats.cancelled} icon="times-circle" color="bg-red-100" />
        <StatCard title="Total Revenue" value={formatCurrency(stats.totalRevenue)} icon="money-bill-wave" color="bg-green-100" />
        <StatCard title="Belum Bayar" value={stats.unpaidCount} icon="exclamation-triangle" color="bg-orange-100" />
        <StatCard title="Rata-rata Waktu" value={stats.avgServingTime} icon="stopwatch" color="bg-purple-100" subtitle="Waktu Penyajian" />
      </div>

      {/* Action Bar */}
      <div className="flex flex-col lg:flex-row gap-4 mb-6">
        <div className="flex gap-3">
          <button
            onClick={loadTransactions}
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
          placeholder="Cari ID transaksi, nomor meja, ID pembayaran, atau nama produk..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Filters */}
      <FilterSection />

      {/* Results Info */}
      <div className="mb-4">
        <p className="text-sm text-gray-600">
          Menampilkan {filteredTransactions.length} dari {transactions.length} transaksi
        </p>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID & Waktu</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Produk</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Metode</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Waktu Penyajian</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Meja & Pembayaran</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading && filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    <div className="flex items-center justify-center">
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Loading data...
                    </div>
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    {transactions.length === 0 ? 'Tidak ada transaksi' : 'Tidak ada transaksi yang sesuai filter'}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div>
                        <div className="text-sm font-medium text-gray-900">#{transaction.id}</div>
                        <div className="text-sm text-gray-500">{formatDate(transaction.created_at)}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="max-w-xs">
                        {transaction.produk.map((product, index) => (
                          <div key={index} className="text-sm text-gray-900">
                            {product.qty}x {product.nama_produk}
                            <span className="text-gray-500 ml-1">({formatCurrency(product.hargaproduk)})</span>
                          </div>
                        ))}
                        <div className="text-xs text-gray-500 mt-1">Total: {transaction.total_qty_produk} item</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{formatCurrency(transaction.totalharga)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <Badge className={getBadgeStyle('serving_method', transaction.metodeserving)}>
                          {transaction.metodeserving}
                        </Badge>
                        <Badge className={getBadgeStyle('payment_method', transaction.metodebayar)}>
                          {transaction.metodebayar}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <Badge className={getBadgeStyle('serving_status', transaction.status_serving)}>
                          <i className={`fas fa-${getStatusIcon(transaction.status_serving)} mr-1`}></i>
                          {transaction.status_serving}
                        </Badge>
                        <Badge className={getBadgeStyle('payment_status', transaction.statusbayar)}>
                          {transaction.statusbayar ? 'Sudah Bayar' : 'Belum Bayar'}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">
                        {transaction.waktu_penyajian ? (
                          <div className="flex items-center space-x-1">
                            <i className="fas fa-clock text-blue-500"></i>
                            <span className="font-medium text-blue-600">{transaction.waktu_penyajian}</span>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">Belum ada data</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">
                        <div>Meja: {transaction.nomeja || '-'}</div>
                        {transaction.id_pembayaran && (
                          <div className="text-xs text-gray-500">ID: {transaction.id_pembayaran}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <ActionButtons transaction={transaction} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for Edit Transaction */}
      {showModal && selectedTransaction && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900">
                Edit Transaksi #{selectedTransaction.id}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600"
                disabled={loading}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <form onSubmit={updateTransaction} className="space-y-4">
              {/* Status Serving */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status Serving
                </label>
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={formData.status_serving || ''}
                  onChange={(e) => setFormData({ ...formData, status_serving: e.target.value })}
                  disabled={loading}
                >
                  {SERVING_STATUS.map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              {/* Status Pembayaran */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status Pembayaran
                </label>
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={formData.statusbayar ? 'true' : 'false'}
                  onChange={(e) => setFormData({ ...formData, statusbayar: e.target.value === 'true' })}
                  disabled={loading}
                >
                  <option value="false">Belum Bayar</option>
                  <option value="true">Sudah Bayar</option>
                </select>
              </div>

              {/* Metode Pembayaran */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={formData.metodebayar || ''}
                  onChange={(e) => setFormData({ ...formData, metodebayar: e.target.value })}
                  disabled={loading}
                >
                  {PAYMENT_METHODS.map(method => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </div>

              {/* Nomor Meja */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nomor Meja
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={formData.nomeja || ''}
                  onChange={(e) => setFormData({ ...formData, nomeja: e.target.value })}
                  placeholder="Contoh: 1, A1, VIP-1"
                  disabled={loading}
                />
              </div>

              {/* ID Pembayaran */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  ID Pembayaran
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={formData.id_pembayaran || ''}
                  onChange={(e) => setFormData({ ...formData, id_pembayaran: e.target.value || null })}
                  placeholder="ID pembayaran (opsional)"
                  disabled={loading}
                />
              </div>

              {/* Waktu Penyajian */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Waktu Penyajian
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  value={formData.waktu_penyajian || ''}
                  onChange={(e) => setFormData({ ...formData, waktu_penyajian: e.target.value || null })}
                  placeholder="Contoh: 5 menit 30 detik"
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Format: "X menit Y detik" atau kosongkan jika belum ada
                </p>
              </div>

              {/* Transaction Details */}
              <div className="border-t pt-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Detail Transaksi</h3>
                <div className="bg-gray-50 p-3 rounded-md space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">ID Transaksi:</span>
                    <span className="font-medium">#{selectedTransaction.id}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Waktu:</span>
                    <span className="font-medium">{formatDate(selectedTransaction.created_at)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Total Item:</span>
                    <span className="font-medium">{selectedTransaction.total_qty_produk}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Total Harga:</span>
                    <span className="font-medium">{formatCurrency(selectedTransaction.totalharga)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Metode Serving:</span>
                    <span className="font-medium">{selectedTransaction.metodeserving}</span>
                  </div>
                  {selectedTransaction.waktu_penyajian && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Waktu Penyajian Saat Ini:</span>
                      <span className="font-medium text-blue-600">{selectedTransaction.waktu_penyajian}</span>
                    </div>
                  )}
                </div>

                {/* Products List */}
                <div className="mt-3">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Produk:</h4>
                  <div className="space-y-1">
                    {selectedTransaction.produk.map((product, index) => (
                      <div key={index} className="text-sm bg-gray-50 p-2 rounded">
                        <div className="flex justify-between">
                          <span>{product.qty}x {product.nama_produk}</span>
                          <span className="font-medium">{formatCurrency(product.qty * product.hargaproduk)}</span>
                        </div>
                        <div className="text-xs text-gray-500">
                          @ {formatCurrency(product.hargaproduk)} per item
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              {/* Modal Actions */}
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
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
                  Update Transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}