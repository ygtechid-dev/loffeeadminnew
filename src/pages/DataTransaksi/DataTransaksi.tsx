import { useEffect, useState } from 'react';
// Note: In real implementation, uncomment these imports:
// import axios from 'axios';
// import { Buffer } from 'buffer';
import { onValue, ref, update } from 'firebase/database';
import * as XLSX from 'xlsx';
import { database } from '../../context/firebase';


interface Transaction {
  id_trx: string;
  trx_id: string;
  place: string;
  tanggal_book: string;
  jam_book_awal: string;
  jam_book_akhir: string;
  seat: string;
  floor: string;
  person: number;
  status: string;
  uang_rsvp: number;
  pay_type: string;
  payment_id?: string;
}

interface MidtransResponse {
  transaction_id: string;
  transaction_status: string;
  transaction_time: string;
  gross_amount: string;
  payment_type: string;
}

const DataTransaksi = () => {
  const [dataTransaksi, setDataTransaksi] = useState<Transaction[]>([]);
  const [filteredTransaksi, setFilteredTransaksi] = useState<Transaction[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | MidtransResponse | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedPlace, setSelectedPlace] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Notification State
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  useEffect(() => {
    loadTransactionData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [dataTransaksi, selectedDate, selectedPlace, searchTerm, statusFilter]);

  const loadTransactionData = () => {
    const transactionsRef = ref(database, 'dataTransaction');
    onValue(transactionsRef, (snapshot) => {
      const data = snapshot.val();
      const transaksiArray: Transaction[] = [];
      
      if (data) {
        for (let id in data) {
          transaksiArray.push({ id_trx: id, ...data[id] });
        }
      }
      
      setDataTransaksi(transaksiArray);
      setFilteredTransaksi(transaksiArray);
    });
  };

  const applyFilters = () => {
    let filtered = [...dataTransaksi];

    // Date filter
    if (selectedDate) {
      filtered = filtered.filter(transaksi => transaksi.tanggal_book === selectedDate);
    }

    // Place filter
    if (selectedPlace) {
      filtered = filtered.filter(transaksi => 
        transaksi.place.toLowerCase().includes(selectedPlace.toLowerCase())
      );
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(transaksi =>
        transaksi.trx_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        transaksi.place.toLowerCase().includes(searchTerm.toLowerCase()) ||
        transaksi.seat.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter) {
      filtered = filtered.filter(transaksi => transaksi.status === statusFilter);
    }

    setFilteredTransaksi(filtered);
    setCurrentPage(1);
  };

  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
    }).format(angka);
  };

  const showNotification = (message: string, type: "success" | "error" | "info" = "info") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleCheckPayment = async (transaksi: Transaction) => {
    if (!transaksi.payment_id) {
      showNotification("Payment ID not found for this transaction", "error");
      return;
    }

    setLoading(true);
    try {
      // Real implementation would use:
      // const response = await axios.get(`https://api.midtrans.com/v2/${transaksi.payment_id}/status`, {
      //   headers: {
      //     Accept: 'application/json',
      //     'Content-Type': 'application/json',
      //     Authorization: `Basic ${Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString('base64')}`,
      //   },
      // });
      // const transactionData: MidtransResponse = response.data;

      // Mock response for demonstration
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const mockTransactionData: MidtransResponse = {
        transaction_id: transaksi.payment_id,
        transaction_status: Math.random() > 0.5 ? 'settlement' : 'pending',
        transaction_time: new Date().toISOString(),
        gross_amount: transaksi.uang_rsvp.toString(),
        payment_type: transaksi.pay_type
      };
      
      if (mockTransactionData.transaction_status !== transaksi.status) {
        const transaksiRef = ref(database, `dataTransaction/${transaksi.trx_id}`);
        await update(transaksiRef, {
          status: mockTransactionData.transaction_status,
        });
        showNotification("Payment status updated successfully", "success");
      } else {
        showNotification("Payment status is up to date", "info");
      }
      
      setSelectedTransaction(mockTransactionData);
      setShowDetailModal(true);
    } catch (error) {
      console.error('Error fetching payment status:', error);
      showNotification("Failed to check payment status", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleShowDetail = (transaksi: Transaction) => {
    setSelectedTransaction(transaksi);
    setShowDetailModal(true);
  };

  const handleExportToExcel = () => {
    if (filteredTransaksi.length === 0) {
      showNotification("No data to export", "error");
      return;
    }

    try {
      // Prepare data for export
      const exportData = filteredTransaksi.map(transaksi => ({
        'Transaction ID': transaksi.trx_id,
        'Outlet': transaksi.place,
        'Date': transaksi.tanggal_book,
        'Start Time': transaksi.jam_book_awal,
        'End Time': transaksi.jam_book_akhir,
        'Seat': transaksi.seat,
        'Floor': transaksi.floor,
        'Persons': transaksi.person,
        'Amount': transaksi.uang_rsvp,
        'Payment Type': transaksi.pay_type,
        'Status': transaksi.status
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Transaksi');
      
      // Auto-width columns
     const maxWidths = exportData.reduce((acc, row) => {
  Object.entries(row).forEach(([value], index) => {
    const stringValue = value?.toString() || '';
    acc[index] = Math.max(acc[index] || 0, stringValue.length + 2);
  });
  return acc;
}, [] as number[]);
      
      worksheet['!cols'] = maxWidths.map(width => ({ width }));
      
      XLSX.writeFile(workbook, `DataTransaksi_${new Date().toISOString().split('T')[0]}.xlsx`);
      showNotification("Data exported successfully", "success");
    } catch (error) {
      console.error('Export error:', error);
      showNotification("Failed to export data", "error");
    }
  };

  const clearFilters = () => {
    setSelectedDate('');
    setSelectedPlace('');
    setSearchTerm('');
    setStatusFilter('');
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'settlement':
      case 'capture':
      case 'success':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'deny':
      case 'cancel':
      case 'expire':
      case 'failure':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Pagination calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredTransaksi.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredTransaksi.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  // Get unique statuses and places for filter dropdowns
  const uniqueStatuses = [...new Set(dataTransaksi.map(t => t.status))];
  const uniquePlaces = [...new Set(dataTransaksi.map(t => t.place))];

  // Statistics calculations
  const totalTransactions = filteredTransaksi.length;
  const totalRevenue = filteredTransaksi.reduce((total, t) => total + (t.uang_rsvp || 0), 0);
  const successfulTransactions = filteredTransaksi.filter(t => 
    ['settlement', 'capture', 'success'].includes(t.status.toLowerCase())
  ).length;
  const pendingTransactions = filteredTransaksi.filter(t => t.status.toLowerCase() === 'pending').length;

  const Notification = () => {
    if (!notification) return null;

    const bgColor = {
      success: "bg-green-100 border-green-500 text-green-700",
      error: "bg-red-100 border-red-500 text-red-700",
      info: "bg-blue-100 border-blue-500 text-blue-700"
    };

    return (
      <div className={`fixed top-4 right-4 z-50 border-l-4 p-4 rounded shadow-lg transition-all duration-300 ${bgColor[notification.type]}`}>
        <div className="flex items-center">
          <i className={`fas fa-${notification.type === 'success' ? 'check-circle' : notification.type === 'error' ? 'exclamation-circle' : 'info-circle'} mr-2`}></i>
          {notification.message}
          <button 
            onClick={() => setNotification(null)}
            className="ml-4 text-current opacity-70 hover:opacity-100"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      </div>
    );
  };

  const StatsCard = ({ title, value, subtitle, color, icon }: {
    title: string;
    value: string | number;
    subtitle?: string;
    color: string;
    icon: string;
  }) => (
    <div className="bg-white rounded-lg shadow-md p-6 border-l-4 hover:shadow-lg transition-shadow duration-200" style={{ borderLeftColor: color }}>
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <i className={`fas fa-${icon} text-2xl`} style={{ color }}></i>
        </div>
        <div className="ml-4">
          <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">{title}</h3>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="text-sm text-gray-600">{subtitle}</p>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <Notification />
      
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Transaction Management</h1>
        <p className="text-gray-600">Monitor and manage all booking transactions across outlets</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <StatsCard 
          title="Total Transactions" 
          value={totalTransactions} 
          color="#3B82F6" 
          icon="receipt"
        />
        <StatsCard 
          title="Total Revenue" 
          value={formatRupiah(totalRevenue)} 
          color="#10B981" 
          icon="dollar-sign"
        />
        <StatsCard 
          title="Successful" 
          value={successfulTransactions} 
          subtitle={`${totalTransactions > 0 ? ((successfulTransactions / totalTransactions) * 100).toFixed(1) : 0}% success rate`}
          color="#10B981" 
          icon="check-circle"
        />
        <StatsCard 
          title="Pending" 
          value={pendingTransactions} 
          subtitle={`${totalTransactions > 0 ? ((pendingTransactions / totalTransactions) * 100).toFixed(1) : 0}% pending`}
          color="#F59E0B" 
          icon="clock"
        />
      </div>

      {/* Filters & Actions */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date Filter</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Outlet Filter</label>
            <select
              value={selectedPlace}
              onChange={(e) => setSelectedPlace(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Outlets</option>
              {uniquePlaces.map(place => (
                <option key={place} value={place}>{place}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search transactions..."
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status Filter</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Statuses</option>
              {uniqueStatuses.map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              onClick={clearFilters}
              className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
              title="Clear all filters"
            >
              <i className="fas fa-refresh mr-2"></i>
              Clear
            </button>
            <button
              onClick={handleExportToExcel}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              title="Export to Excel"
            >
              <i className="fas fa-file-excel mr-2"></i>
              Export
            </button>
          </div>
        </div>

        {/* Results summary */}
        <div className="text-sm text-gray-600">
          Showing {filteredTransaksi.length} of {dataTransaksi.length} transactions
          {totalRevenue > 0 && (
            <span className="ml-4">
              • Total filtered revenue: <span className="font-medium">{formatRupiah(totalRevenue)}</span>
            </span>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-lg shadow-md p-8 text-center mb-6">
          <i className="fas fa-spinner fa-spin text-3xl text-blue-500 mb-4"></i>
          <p className="text-gray-600">Checking payment status...</p>
        </div>
      )}

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Transaction ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Outlet
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Booking Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Seat Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currentItems.map((transaksi) => (
                <tr key={transaksi.id_trx} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{transaksi.trx_id}</div>
                    <div className="text-xs text-gray-500">{transaksi.pay_type}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{transaksi.place}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{transaksi.tanggal_book}</div>
                    <div className="text-xs text-gray-500">
                      {transaksi.jam_book_awal} - {transaksi.jam_book_akhir}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">Seat {transaksi.seat}</div>
                    <div className="text-xs text-gray-500">
                      Floor {transaksi.floor} • {transaksi.person} person(s)
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {formatRupiah(transaksi.uang_rsvp)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${getStatusColor(transaksi.status)}`}>
                      {transaksi.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleCheckPayment(transaksi)}
                        disabled={loading || !transaksi.payment_id}
                        className="inline-flex items-center px-3 py-1 border border-transparent text-xs leading-4 font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        title={!transaksi.payment_id ? "No payment ID available" : "Check payment status"}
                      >
                        <i className="fas fa-credit-card mr-1"></i>
                        Check
                      </button>
                      <button
                        onClick={() => handleShowDetail(transaksi)}
                        className="inline-flex items-center px-3 py-1 border border-transparent text-xs leading-4 font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
                      >
                        <i className="fas fa-eye mr-1"></i>
                        Detail
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => paginate(currentPage - 1)}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => paginate(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{indexOfFirstItem + 1}</span> to{' '}
                  <span className="font-medium">{Math.min(indexOfLastItem, filteredTransaksi.length)}</span> of{' '}
                  <span className="font-medium">{filteredTransaksi.length}</span> results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  <button
                    onClick={() => paginate(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  {[...Array(Math.min(totalPages, 7))].map((_, index) => {
                    let pageNumber;
                    if (totalPages <= 7) {
                      pageNumber = index + 1;
                    } else if (currentPage <= 4) {
                      pageNumber = index + 1;
                    } else if (currentPage >= totalPages - 3) {
                      pageNumber = totalPages - 6 + index;
                    } else {
                      pageNumber = currentPage - 3 + index;
                    }

                    return (
                      <button
                        key={pageNumber}
                        onClick={() => paginate(pageNumber)}
                        className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                          currentPage === pageNumber
                            ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                            : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => paginate(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && filteredTransaksi.length === 0 && (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <i className="fas fa-receipt text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
          <p className="text-gray-600 mb-4">
            {dataTransaksi.length === 0 
              ? "No transactions have been recorded yet."
              : "Try adjusting your filters or search terms."
            }
          </p>
          {dataTransaksi.length > 0 && filteredTransaksi.length === 0 && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedTransaction && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Transaction Details</h3>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-500">Transaction ID:</span>
                    <span className="text-sm font-mono text-gray-900">
                      {'transaction_id' in selectedTransaction ? selectedTransaction.transaction_id : selectedTransaction.trx_id}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-500">Status:</span>
                  <span className={`text-sm px-2 py-1 rounded-full ${getStatusColor('transaction_status' in selectedTransaction ? selectedTransaction.transaction_status : selectedTransaction.status)}`}>
                    {'transaction_status' in selectedTransaction ? selectedTransaction.transaction_status : selectedTransaction.status}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-500">Date:</span>
                  <span className="text-sm text-gray-900">
                    {'transaction_time' in selectedTransaction 
                      ? new Date(selectedTransaction.transaction_time).toLocaleString('id-ID')
                      : selectedTransaction.tanggal_book
                    }
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-500">Amount:</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatRupiah('gross_amount' in selectedTransaction ? parseInt(selectedTransaction.gross_amount) : selectedTransaction.uang_rsvp)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-500">Payment Type:</span>
                  <span className="text-sm text-gray-900">
                    {'payment_type' in selectedTransaction ? selectedTransaction.payment_type : selectedTransaction.pay_type}
                  </span>
                </div>

                {'place' in selectedTransaction && (
                  <>
                    <hr className="my-4"/>
                    <h4 className="text-sm font-semibold text-gray-700 mb-3">Booking Information</h4>
                    
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-500">Outlet:</span>
                      <span className="text-sm text-gray-900">{selectedTransaction.place}</span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-500">Seat:</span>
                      <span className="text-sm text-gray-900">
                        Seat {selectedTransaction.seat}, Floor {selectedTransaction.floor}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-500">Time:</span>
                      <span className="text-sm text-gray-900">
                        {selectedTransaction.jam_book_awal} - {selectedTransaction.jam_book_akhir}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-500">Persons:</span>
                      <span className="text-sm text-gray-900">{selectedTransaction.person} person(s)</span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                >
                  Close
                </button>
                {'place' in selectedTransaction && selectedTransaction.payment_id && (
                  <button
                    onClick={() => {
                      setShowDetailModal(false);
                      handleCheckPayment(selectedTransaction);
                    }}
                    disabled={loading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-refresh mr-2"></i>
                    Check Payment
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTransaksi;