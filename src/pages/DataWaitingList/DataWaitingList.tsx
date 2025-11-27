import { onValue, ref, update, remove } from 'firebase/database';
import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { database } from '../../context/firebase';

interface WaitingListItem {
  id: string;
  userId: string;
  tanggalScan: string;
  nomorWaiting: number;
  whatsapp: string;
  info: {
    nama_outlet: string;
    tanggal_wl: string;
  };
  statusCalled?: boolean;
  calledAt?: string;
  calledBy?: string;
}

const DataWaitingList = () => {
  const [waitingList, setWaitingList] = useState<WaitingListItem[]>([]);
  const [filteredWaitingList, setFilteredWaitingList] = useState<WaitingListItem[]>([]);
  const [calledQueue, setCalledQueue] = useState<WaitingListItem[]>([]);
  const [filterOutlet, setFilterOutlet] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, waiting, called
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'waiting' | 'called'>('waiting');

  // Notification State
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  // Modal States
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<WaitingListItem | null>(null);
  const [showCallModal, setShowCallModal] = useState(false);
  const [itemToCall, setItemToCall] = useState<WaitingListItem | null>(null);

  useEffect(() => {
    loadWaitingListData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [waitingList, calledQueue, filterOutlet, filterDate, filterStatus, searchTerm, activeTab]);

 const applyFilters = () => {
  let filtered = activeTab === 'waiting' ? [...waitingList] : [...calledQueue];

  // Outlet filter
  if (filterOutlet) {
    filtered = filtered.filter((item) =>
      item.info.nama_outlet.toLowerCase().includes(filterOutlet.toLowerCase())
    );
  }

  // Date filter
  if (filterDate) {
    filtered = filtered.filter((item) =>
      item.info.tanggal_wl === filterDate
    );
  }

  // Status filter - PERBAIKAN DISINI
  if (filterStatus !== 'all') {
    if (filterStatus === 'waiting') {
      // Tampilkan hanya yang belum dipanggil (statusCalled false atau undefined)
      filtered = filtered.filter(item => !item.statusCalled);
    } else if (filterStatus === 'called') {
      // Tampilkan hanya yang sudah dipanggil (statusCalled true)
      filtered = filtered.filter(item => item.statusCalled === true);
    }
  }

  // Search filter
  if (searchTerm) {
    filtered = filtered.filter((item) =>
      item.userId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.info.nama_outlet.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.nomorWaiting.toString().includes(searchTerm)
    );
  }

  setFilteredWaitingList(filtered);
  setCurrentPage(1);
};

// Perbaikan pada loadWaitingListData untuk konsistensi
const loadWaitingListData = () => {
  setLoading(true);
  const waitingListRef = ref(database, 'waitingList');
  
  onValue(waitingListRef, (snapshot) => {
    const data = snapshot.val();
    const allData: WaitingListItem[] = [];
    const waitingData: WaitingListItem[] = [];
    const calledData: WaitingListItem[] = [];

    if (data) {
      for (let id in data) {
        const item = { id, ...data[id] };
        allData.push(item);
        
        // PERBAIKAN: Pastikan konsistensi dalam pengecekan status
        if (item.statusCalled === true) {
          calledData.push(item);
        } else {
          // statusCalled false, undefined, atau null dianggap waiting
          waitingData.push(item);
        }
      }
    }

    // Sort by scan date (newest first)
    waitingData.sort((a, b) => new Date(b.tanggalScan).getTime() - new Date(a.tanggalScan).getTime());
    calledData.sort((a, b) => new Date(b.calledAt || b.tanggalScan).getTime() - new Date(a.calledAt || a.tanggalScan).getTime());

    setWaitingList(waitingData);
    setCalledQueue(calledData);
    setLoading(false);
  });
};


  const showNotification = (message: string, type: "success" | "error" | "info" = "info") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Call Queue Function
  const handleCallQueue = async (item: WaitingListItem) => {
    setItemToCall(item);
    setShowCallModal(true);
  };

  const confirmCallQueue = async () => {
    if (!itemToCall) return;

    try {
      const waitingListRef = ref(database, `waitingList/${itemToCall.id}`);
      await update(waitingListRef, {
        statusCalled: true,
        calledAt: new Date().toISOString(),
        calledBy: 'Admin' // You can replace this with actual admin name
      });

     const waMessage = `🔔 *PANGGILAN ANTRIAN WAITING LIST*

Halo! Nomor antrian waiting list Anda telah dipanggil di ${itemToCall.info.nama_outlet}.
Terima kasih atas kesabaran Anda menunggu.

---
☕ *Loffee Coffee & Eatery*`

await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
        'Authorization': 'VdyewJroqj2HKB78hkCN',
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        "target": itemToCall.whatsapp,
        "message": waMessage
    })
});


      showNotification(`Antrian nomor ${itemToCall.nomorWaiting} berhasil dipanggil`, "success");
      setShowCallModal(false);
      setItemToCall(null);
      
    } catch (error) {
      console.error('Error calling queue:', error);
      showNotification("Gagal memanggil antrian", "error");
    }
  };

  // Delete Function
  const handleDeleteQueue = async (item: WaitingListItem) => {
    setItemToDelete(item);
    setShowDeleteModal(true);
  };

  const confirmDeleteQueue = async () => {
    if (!itemToDelete) return;

    try {
      const waitingListRef = ref(database, `waitingList/${itemToDelete.id}`);
      await remove(waitingListRef);

      showNotification(`Antrian nomor ${itemToDelete.nomorWaiting} berhasil dihapus`, "success");
      setShowDeleteModal(false);
      setItemToDelete(null);
    } catch (error) {
      console.error('Error deleting queue:', error);
      showNotification("Gagal menghapus antrian", "error");
    }
  };

  // Reset Called Status Function
  const handleResetCalledStatus = async (item: WaitingListItem) => {
    try {
      const waitingListRef = ref(database, `waitingList/${item.id}`);
      await update(waitingListRef, {
        statusCalled: false,
        calledAt: null,
        calledBy: null
      });

      showNotification(`Status antrian nomor ${item.nomorWaiting} berhasil direset`, "success");
    } catch (error) {
      console.error('Error resetting called status:', error);
      showNotification("Gagal mereset status antrian", "error");
    }
  };

  const handleExportToExcel = () => {
    if (filteredWaitingList.length === 0) {
      showNotification("No data to export", "error");
      return;
    }

    try {
      const exportData = filteredWaitingList.map(item => ({
        'Scan Date': new Date(item.tanggalScan).toLocaleString('id-ID'),
        'Outlet Name': item.info.nama_outlet,
        'Waiting List Date': item.info.tanggal_wl,
        'Waiting Number': item.nomorWaiting,
        'Status': item.statusCalled ? 'Called' : 'Waiting',
        'Called At': item.calledAt ? new Date(item.calledAt).toLocaleString('id-ID') : '-',
        'Called By': item.calledBy || '-'
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Waiting List');
      
      // Auto-width columns
      const maxWidths = exportData.reduce((acc, row) => {
        Object.entries(row).forEach(([, value], index) => {
          const stringValue = value?.toString() || '';
          acc[index] = Math.max(acc[index] || 0, stringValue.length + 2);
        });
        return acc;
      }, [] as number[]);
      
      worksheet['!cols'] = maxWidths.map(width => ({ width }));
      
      XLSX.writeFile(workbook, `WaitingList_${activeTab}_${new Date().toISOString().split('T')[0]}.xlsx`);
      showNotification("Data exported successfully", "success");
    } catch (error) {
      console.error('Export error:', error);
      showNotification("Failed to export data", "error");
    }
  };

  const clearFilters = () => {
    setFilterOutlet('');
    setFilterDate('');
    setFilterStatus('all');
    setSearchTerm('');
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('id-ID', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Pagination calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredWaitingList.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredWaitingList.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  // Get unique outlets and dates for filter dropdowns
  const getCurrentData = () => activeTab === 'waiting' ? waitingList : calledQueue;
  const allData = [...waitingList, ...calledQueue];
  const uniqueOutlets = [...new Set(allData.map(item => item.info.nama_outlet))];
  const uniqueDates = [...new Set(allData.map(item => item.info.tanggal_wl))].sort().reverse();

  // Statistics calculations
  const currentData = getCurrentData();
  const totalWaitingList = filteredWaitingList.length;
  const todayDate = new Date().toISOString().split('T')[0];
  const todayWaitingList = currentData.filter(item => item.info.tanggal_wl === todayDate).length;
  const avgWaitingNumber = currentData.length > 0 
    ? (currentData.reduce((sum, item) => sum + item.nomorWaiting, 0) / currentData.length).toFixed(1)
    : 0;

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

  // Modals
  const DeleteModal = () => (
    <div className={`fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 ${showDeleteModal ? 'block' : 'hidden'}`}>
      <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
        <div className="mt-3 text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
            <i className="fas fa-exclamation-triangle text-red-600"></i>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mt-5">Hapus Antrian</h3>
          <div className="mt-2 px-7 py-3">
            <p className="text-sm text-gray-500">
              Apakah Anda yakin ingin menghapus antrian nomor <strong>{itemToDelete?.nomorWaiting}</strong>?
              <br />
              <span className="text-red-600">Tindakan ini tidak dapat dibatalkan.</span>
            </p>
          </div>
          <div className="items-center px-4 py-3">
            <button
              onClick={() => setShowDeleteModal(false)}
              className="px-4 py-2 bg-gray-500 text-white text-base font-medium rounded-md w-24 mr-2 hover:bg-gray-600"
            >
              Batal
            </button>
            <button
              onClick={confirmDeleteQueue}
              className="px-4 py-2 bg-red-500 text-white text-base font-medium rounded-md w-24 hover:bg-red-600"
            >
              Hapus
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const CallModal = () => (
    <div className={`fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 ${showCallModal ? 'block' : 'hidden'}`}>
      <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
        <div className="mt-3 text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
            <i className="fas fa-bullhorn text-blue-600"></i>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mt-5">Panggil Antrian</h3>
          <div className="mt-2 px-7 py-3">
            <p className="text-sm text-gray-500">
              Apakah Anda yakin ingin memanggil antrian nomor <strong>{itemToCall?.nomorWaiting}</strong>?
              <br />
              <span className="text-blue-600">Status akan berubah menjadi "Dipanggil"</span>
            </p>
          </div>
          <div className="items-center px-4 py-3">
            <button
              onClick={() => setShowCallModal(false)}
              className="px-4 py-2 bg-gray-500 text-white text-base font-medium rounded-md w-24 mr-2 hover:bg-gray-600"
            >
              Batal
            </button>
            <button
              onClick={confirmCallQueue}
              className="px-4 py-2 bg-blue-500 text-white text-base font-medium rounded-md w-24 hover:bg-blue-600"
            >
              Panggil
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <Notification />
      <DeleteModal />
      <CallModal />
      
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Waiting List Management</h1>
        <p className="text-gray-600">Monitor and manage customer waiting lists across all outlets</p>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('waiting')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'waiting'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <i className="fas fa-clock mr-2"></i>
              Antrian Menunggu ({waitingList.length})
            </button>
            <button
              onClick={() => setActiveTab('called')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'called'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <i className="fas fa-bullhorn mr-2"></i>
              Antrian Dipanggil ({calledQueue.length})
            </button>
          </nav>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <StatsCard 
          title={activeTab === 'waiting' ? "Total Menunggu" : "Total Dipanggil"}
          value={activeTab === 'waiting' ? waitingList.length : calledQueue.length} 
          color="#3B82F6" 
          icon={activeTab === 'waiting' ? "clock" : "bullhorn"}
        />
        <StatsCard 
          title={activeTab === 'waiting' ? "Hari Ini Menunggu" : "Hari Ini Dipanggil"}
          value={todayWaitingList} 
          color="#10B981" 
          icon="calendar-day"
        />
        {/* <StatsCard 
          title="Rata-rata Nomor Antrian" 
          value={avgWaitingNumber} 
          color="#F59E0B" 
          icon="chart-line"
        />
        <StatsCard 
          title="Outlet Aktif" 
          value={uniqueOutlets.length} 
          color="#8B5CF6" 
          icon="store"
        /> */}
      </div>

      {/* Filters & Actions */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Outlet Filter</label>
            <select
              value={filterOutlet}
              onChange={(e) => setFilterOutlet(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Outlets</option>
              {uniqueOutlets.map(outlet => (
                <option key={outlet} value={outlet}>{outlet}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date Filter</label>
            <select
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Dates</option>
              {uniqueDates.map(date => (
                <option key={date} value={date}>{date}</option>
              ))}
            </select>
          </div>

          {activeTab === 'waiting' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status Filter</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Status</option>
                <option value="waiting">Menunggu</option>
                <option value="called">Dipanggil</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by ID, outlet, or number..."
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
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
        {/* <div className="text-sm text-gray-600">
          Showing {filteredWaitingList.length} of {activeTab === 'waiting' ? waitingList.length : calledQueue.length} {activeTab === 'waiting' ? 'waiting' : 'called'} entries
          {filteredWaitingList.length > 0 && (
            <span className="ml-4">
              • Average waiting number: <span className="font-medium">{avgWaitingNumber}</span>
            </span>
          )}
        </div> */}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-lg shadow-md p-8 text-center mb-6">
          <i className="fas fa-spinner fa-spin text-3xl text-blue-500 mb-4"></i>
          <p className="text-gray-600">Loading waiting list data...</p>
        </div>
      )}

      {/* Waiting List Table */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Scan Date & Time
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Outlet Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Waiting List Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Waiting Number
                </th>
                {activeTab === 'called' && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Called Info
                  </th>
                )}
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currentItems.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-8 w-8">
                        <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                          <i className="fas fa-user text-blue-600 text-sm"></i>
                        </div>
                      </div>
                      <div className="ml-3">
                        <div className="text-sm font-medium text-gray-900">{item.userId}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{formatDateTime(item.tanggalScan)}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <i className="fas fa-store text-gray-400 mr-2"></i>
                      <div className="text-sm text-gray-900">{item.info.nama_outlet}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{item.info.tanggal_wl}</div>
                    <div className="text-xs text-gray-500">
                      {item.info.tanggal_wl === todayDate ? 'Today' : 
                       new Date(item.info.tanggal_wl).toLocaleDateString('id-ID', { weekday: 'short', month: 'short', day: 'numeric' })
                      }
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                      activeTab === 'waiting' 
                        ? 'bg-blue-100 text-blue-800' 
                        : 'bg-green-100 text-green-800'
                    }`}>
                      <i className={`fas fa-${activeTab === 'waiting' ? 'hashtag' : 'bullhorn'} mr-1 text-xs`}></i>
                      {item.nomorWaiting}
                    </span>
                  </td>
                  {activeTab === 'called' && (
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {item.calledAt && formatDateTime(item.calledAt)}
                      </div>
                      <div className="text-xs text-gray-500">
                        by {item.calledBy || 'System'}
                      </div>
                    </td>
                  )}
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      {activeTab === 'waiting' ? (
                        <>
                          <button
                            onClick={() => handleCallQueue(item)}
                            className="text-blue-600 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-3 py-1 rounded-md transition-colors"
                            title="Panggil Antrian"
                          >
                            <i className="fas fa-bullhorn mr-1"></i>
                            Panggil
                          </button>
                          <button
                            onClick={() => handleDeleteQueue(item)}
                            className="text-red-600 hover:text-red-900 bg-red-50 hover:bg-red-100 px-3 py-1 rounded-md transition-colors"
                            title="Hapus Antrian"
                          >
                            <i className="fas fa-trash mr-1"></i>
                            Hapus
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleResetCalledStatus(item)}
                            className="text-orange-600 hover:text-orange-900 bg-orange-50 hover:bg-orange-100 px-3 py-1 rounded-md transition-colors"
                            title="Reset ke Menunggu"
                          >
                            <i className="fas fa-undo mr-1"></i>
                            Reset
                          </button>
                          <button
                            onClick={() => handleDeleteQueue(item)}
                            className="text-red-600 hover:text-red-900 bg-red-50 hover:bg-red-100 px-3 py-1 rounded-md transition-colors"
                            title="Hapus Antrian"
                          >
                            <i className="fas fa-trash mr-1"></i>
                            Hapus
                          </button>
                        </>
                      )}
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
                  <span className="font-medium">{Math.min(indexOfLastItem, filteredWaitingList.length)}</span> of{' '}
                  <span className="font-medium">{filteredWaitingList.length}</span> results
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
      {!loading && filteredWaitingList.length === 0 && (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <i className={`fas fa-${activeTab === 'waiting' ? 'clock' : 'bullhorn'} text-4xl text-gray-400 mb-4`}></i>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {activeTab === 'waiting' ? 'No waiting queue found' : 'No called queue found'}
          </h3>
          <p className="text-gray-600 mb-4">
            {(activeTab === 'waiting' ? waitingList.length : calledQueue.length) === 0 
              ? `No ${activeTab === 'waiting' ? 'waiting' : 'called'} queue entries have been recorded yet.`
              : "Try adjusting your filters or search terms."
            }
          </p>
          {(activeTab === 'waiting' ? waitingList.length : calledQueue.length) > 0 && filteredWaitingList.length === 0 && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Quick Action Panel */}
      {/* {activeTab === 'waiting' && waitingList.filter(item => !item.statusCalled).length > 0 && (
        <div className="fixed bottom-6 right-6 bg-white rounded-lg shadow-lg border border-gray-200 p-4 max-w-sm">
          <h3 className="text-sm font-medium text-gray-900 mb-3">
            <i className="fas fa-bolt text-yellow-500 mr-2"></i>
            Quick Actions
          </h3>
          <div className="space-y-2">
            <div className="text-xs text-gray-600">
              Next in queue: #{waitingList.filter(item => !item.statusCalled).sort((a, b) => a.nomorWaiting - b.nomorWaiting)[0]?.nomorWaiting}
            </div>
            <button
              onClick={() => {
                const nextItem = waitingList.filter(item => !item.statusCalled).sort((a, b) => a.nomorWaiting - b.nomorWaiting)[0];
                if (nextItem) handleCallQueue(nextItem);
              }}
              className="w-full px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
            >
              <i className="fas fa-bullhorn mr-2"></i>
              Call Next Queue
            </button>
          </div>
        </div>
      )} */}

      {/* Real-time Status Badge */}
      <div className="fixed top-24 right-6 z-40">
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 min-w-48">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse mr-2"></div>
              <span className="text-sm font-medium text-gray-900">Live Status</span>
            </div>
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-gray-600">Waiting:</span>
              <span className="font-medium text-blue-600">{waitingList.filter(item => !item.statusCalled).length}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-600">Called:</span>
              <span className="font-medium text-green-600">{calledQueue.length}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-600">Total Today:</span>
              <span className="font-medium text-gray-900">
                {[...waitingList, ...calledQueue].filter(item => item.info.tanggal_wl === todayDate).length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataWaitingList;