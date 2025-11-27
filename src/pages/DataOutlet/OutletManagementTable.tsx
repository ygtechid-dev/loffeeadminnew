import React, { useEffect, useState } from "react";
import { database } from "../../context/firebase";
import { ref, onValue, remove, update, set } from "firebase/database";
import { addDays, format } from "date-fns";

interface Outlet {
  uid: string;
  nama_outlet: string;
  lokasi: string;
  harga_dp: number;
  jumlah_meja?: number;
  barcode_wl?: string;
  qr_pict?: string;
  file_bookmenu?: string;
  tanggal_wl?: string;
  total_floors?: number;
  total_seats_per_floor?: number;
  created_at?: string;
  id_outlet?: number;
}

export default function OutletManagementTable() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [filteredOutlets, setFilteredOutlets] = useState<Outlet[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<Outlet | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingQR, setIsGeneratingQR] = useState(false);
  const [newData, setNewData] = useState<Partial<Outlet>>({
    nama_outlet: "",
    lokasi: "",
    harga_dp: undefined,
    jumlah_meja: undefined,
    barcode_wl: "",
    qr_pict: "",
    file_bookmenu: "",
    tanggal_wl: "",
    total_floors: undefined,
    total_seats_per_floor: undefined,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [floorData, setFloorData] = useState([]);

  // Generate QR Code function
  const generateQRCode = async (outletName: string): Promise<string> => {
    try {
      setIsGeneratingQR(true);
      
      // Data yang akan di-encode dalam QR code
      const qrData = {
        nama_outlet: outletName,
        nama: "From Mobile Loffee"
      };

      // Convert data to JSON string
      const qrString = JSON.stringify(qrData);
      
      // Generate QR code menggunakan QR Server API
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrString)}`;
      
      return qrCodeUrl;
    } catch (error) {
      console.error("Error generating QR code:", error);
      throw error;
    } finally {
      setIsGeneratingQR(false);
    }
  };

  useEffect(() => {
    const floorRef = ref(database, "floorByDates");
    onValue(floorRef, (snapshot) => {
      const data = snapshot.val();
      setFloorData(data || []);
    });
  }, []);

  useEffect(() => {
    const outletRef = ref(database, "outletsetting");
    onValue(outletRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const outletList = Object.keys(data).map((key) => ({
          uid: key,
          ...data[key],
        }));
        setOutlets(outletList);
        setFilteredOutlets(outletList);
      }
    });
  }, []);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value.toLowerCase();
    setSearchTerm(term);

    const filtered = outlets.filter(
      (outlet) =>
        outlet.nama_outlet.toLowerCase().includes(term) ||
        outlet.lokasi.toLowerCase().includes(term)
    );
    setFilteredOutlets(filtered);
  };

  const handleDelete = (uid: string) => {
    if (window.confirm("Are you sure you want to delete this outlet?")) {
      const outletRef = ref(database, `outletsetting/${uid}`);
      remove(outletRef)
        .then(() => {
          alert("Outlet deleted successfully!");
        })
        .catch((error) => {
          console.error("Error deleting outlet: ", error);
        });
    }
  };

  const handleEdit = (outlet: Outlet) => {
    setSelectedOutlet(outlet);
    setNewData({
      nama_outlet: outlet.nama_outlet,
      lokasi: outlet.lokasi,
      harga_dp: outlet.harga_dp,
      jumlah_meja: outlet.jumlah_meja,
      barcode_wl: outlet.barcode_wl,
      qr_pict: outlet.qr_pict,
      file_bookmenu: outlet.file_bookmenu,
      tanggal_wl: outlet.tanggal_wl,
      total_floors: outlet.total_floors,
      total_seats_per_floor: outlet.total_seats_per_floor,
    });
    setShowEditModal(true);
  };

  const handleUpdate = () => {
    if (selectedOutlet) {
      // Clean data to remove undefined values
      const cleanData = Object.fromEntries(
        Object.entries(newData).filter(([_, value]) => value !== undefined && value !== null)
      );
      
      const outletRef = ref(database, `outletsetting/${selectedOutlet.uid}`);
      update(outletRef, cleanData)
        .then(() => {
          alert("Outlet updated successfully!");
          resetForm();
          setShowEditModal(false);
          setSelectedOutlet(null);
        })
        .catch((error) => {
          console.error("Error updating outlet: ", error);
        });
    }
  };

  const resetForm = () => {
    setNewData({
      nama_outlet: "",
      lokasi: "",
      harga_dp: undefined,
      jumlah_meja: undefined,
      barcode_wl: "",
      qr_pict: "",
      file_bookmenu: "",
      tanggal_wl: "",
      total_floors: undefined,
      total_seats_per_floor: undefined,
    });
  };

  function generateDateRange(startDate: Date, endDate: Date) {
    const dateArray = [];
    let currentDate = startDate;

    while (currentDate <= endDate) {
      dateArray.push(format(currentDate, "dd-MM-yyyy"));
      currentDate = addDays(currentDate, 1);
    }

    return dateArray;
  }

  const handleAdd = async () => {
    setIsLoading(true);

    const createdAt = new Date();

    if (
      !newData.nama_outlet ||
      !newData.harga_dp ||
      !newData.lokasi ||
      !newData.total_floors ||
      !newData.total_seats_per_floor
    ) {
      alert("Please fill all required data!");
      setIsLoading(false);
      return;
    }

    try {
      // Generate QR Code
      const qrCodeUrl = await generateQRCode(newData.nama_outlet);

      // Clean data to remove undefined values
      const cleanData = {
        nama_outlet: newData.nama_outlet || "",
        lokasi: newData.lokasi || "",
        harga_dp: newData.harga_dp || 0,
        total_floors: newData.total_floors || 0,
        total_seats_per_floor: newData.total_seats_per_floor || 0,
        jumlah_meja: newData.jumlah_meja || 0,
        barcode_wl: newData.barcode_wl || "",
        qr_pict: qrCodeUrl, // Save QR code URL
        file_bookmenu: newData.file_bookmenu || "",
        tanggal_wl: newData.tanggal_wl || "",
        created_at: createdAt.toISOString(),
        id_outlet: outlets.length + 1,
      };

      const newEntryRef = ref(database, `outletsetting/${outlets.length + 1}`);
      await set(newEntryRef, cleanData);

      // Close modal and reset form immediately
      setShowAddModal(false);
      resetForm();
      setIsLoading(false);
      
      alert("Outlet added successfully with QR code!");
      
      // Add floor data in background without blocking UI
      addFloorByDatesInBackground(createdAt);
      
    } catch (error) {
      console.error("Error adding outlet:", error);
      alert("Error adding outlet. Please try again.");
      setIsLoading(false);
    }
  };

  // Regenerate QR Code function for existing outlets
  const handleRegenerateQR = async (outlet: Outlet) => {
    if (window.confirm("Are you sure you want to regenerate QR code for this outlet?")) {
      try {
        setIsGeneratingQR(true);
        const qrCodeUrl = await generateQRCode(outlet.nama_outlet);
        
        const outletRef = ref(database, `outletsetting/${outlet.uid}`);
        await update(outletRef, { qr_pict: qrCodeUrl });
        
        alert("QR code regenerated successfully!");
      } catch (error) {
        console.error("Error regenerating QR code:", error);
        alert("Error regenerating QR code. Please try again.");
      } finally {
        setIsGeneratingQR(false);
      }
    }
  };

  // Background function to add floor data without blocking UI
  function addFloorByDatesInBackground(startDate: Date) {
    // Only generate data for next 30 days instead of 1 year to prevent overload
    const endDate = addDays(startDate, 30);
    const dateRangeArray = generateDateRange(startDate, endDate);

    // Process in smaller batches to prevent overwhelming Firebase
    const batchSize = 10;
    const batches = [];
    
    for (let i = 0; i < dateRangeArray.length; i += batchSize) {
      batches.push(dateRangeArray.slice(i, i + batchSize));
    }

    // Process each batch with delay
    batches.forEach((batch, batchIndex) => {
      setTimeout(() => {
        const batchPromises = batch.map((currentFormattedDate, index) => {
          const actualIndex = batchIndex * batchSize + index;
          
          const newFloors = Array.from(
            { length: newData.total_floors || 0 },
            (_, floorIndex) => ({
              floor_id: floorIndex + 1,
              id_outlet: outlets.length + 1,
              seats: Array.from(
                { length: newData.total_seats_per_floor || 0 },
                (_, seatIndex) => ({
                  seat_id: seatIndex + 1,
                  status: "available",
                })
              ),
            })
          );

          const newEntry = {
            date: currentFormattedDate,
            floors: newFloors,
            id: (floorData.length + actualIndex).toString(),
            name: newData.nama_outlet,
          };

          const newEntryRef = ref(
            database,
            `floorByDates/${floorData.length + actualIndex}`
          );
          return set(newEntryRef, newEntry);
        });

        Promise.all(batchPromises).catch((error) =>
          console.error(`Error adding floor data batch ${batchIndex}:`, error)
        );
      }, batchIndex * 1000); // 1 second delay between batches
    });
  }

  const handleDetail = (outlet: Outlet) => {
    setSelectedOutlet(outlet);
    setShowDetailModal(true);
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  // Helper function for number input handling
  const handleNumberChange = (field: string, value: string) => {
    const numValue = value === '' ? undefined : parseInt(value);
    setNewData({ ...newData, [field]: numValue });
  };

  // Badge Component
  const Badge: React.FC<{ children: React.ReactNode; className?: string }> = ({ 
    children, 
    className = "" 
  }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Outlet Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage your restaurant outlets and locations
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        {/* Add Button */}
        <button
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
          onClick={() => setShowAddModal(true)}
        >
          Add New Outlet
        </button>

        {/* Search Input */}
        <input
          type="text"
          placeholder="Search by outlet name or location..."
          value={searchTerm}
          onChange={handleSearch}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            {/* Table Header */}
            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Outlet
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Location
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Booking Price
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Capacity
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  QR Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
              {filteredOutlets.map((outlet) => (
                <tr key={outlet.uid} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                        {getInitials(outlet.nama_outlet)}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {outlet.nama_outlet}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          ID: {outlet.uid}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 dark:text-white">
                      {outlet.lokasi}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {formatCurrency(outlet.harga_dp)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 dark:text-white">
                      {outlet.total_floors ? (
                        <div>
                          <div>{outlet.total_floors} Floors</div>
                          <div className="text-xs text-gray-500">
                            {outlet.total_seats_per_floor} seats/floor
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div>{outlet.jumlah_meja || 0} Tables</div>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {outlet.qr_pict ? (
                      <div className="flex items-center gap-2">
                        <img 
                          src={outlet.qr_pict} 
                          alt="QR Code" 
                          className="w-8 h-8 object-contain"
                        />
                        <button
                          className="text-xs text-blue-600 hover:text-blue-800"
                          onClick={() => handleRegenerateQR(outlet)}
                          disabled={isGeneratingQR}
                        >
                          {isGeneratingQR ? "..." : "Regenerate"}
                        </button>
                      </div>
                    ) : (
                      <button
                        className="text-xs text-green-600 hover:text-green-800"
                        onClick={() => handleRegenerateQR(outlet)}
                        disabled={isGeneratingQR}
                      >
                        {isGeneratingQR ? "Generating..." : "Generate QR"}
                      </button>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                      Active
                    </Badge>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex gap-2">
                      <button
                        className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 transition-colors"
                        onClick={() => handleEdit(outlet)}
                      >
                        Edit
                      </button>
                      <button
                        className="px-3 py-1 text-xs font-medium text-green-600 bg-green-50 rounded-md hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40 transition-colors"
                        onClick={() => handleDetail(outlet)}
                      >
                        Detail
                      </button>
                      <button
                        className="px-3 py-1 text-xs font-medium text-red-600 bg-red-50 rounded-md hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40 transition-colors"
                        onClick={() => handleDelete(outlet.uid)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Add New Outlet</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Outlet Name *
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.nama_outlet || ''}
                  onChange={(e) => setNewData({ ...newData, nama_outlet: e.target.value })}
                  placeholder="Enter outlet name"
                  disabled={isLoading}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Location *
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.lokasi || ''}
                  onChange={(e) => setNewData({ ...newData, lokasi: e.target.value })}
                  placeholder="Enter location"
                  disabled={isLoading}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Booking Price (IDR) *
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.harga_dp ?? ''}
                  onChange={(e) => handleNumberChange('harga_dp', e.target.value)}
                  placeholder="Enter booking price"
                  disabled={isLoading}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Total Floors *
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.total_floors ?? ''}
                  onChange={(e) => handleNumberChange('total_floors', e.target.value)}
                  placeholder="Enter number of floors"
                  disabled={isLoading}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Seats per Floor *
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.total_seats_per_floor ?? ''}
                  onChange={(e) => handleNumberChange('total_seats_per_floor', e.target.value)}
                  placeholder="Enter seats per floor"
                  disabled={isLoading}
                />
              </div>

              {/* QR Code Generation Status */}
              {isGeneratingQR && (
                <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                  <div className="flex items-center gap-2">
                    <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                    <span className="text-sm text-blue-700">Generating QR Code...</span>
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500 disabled:opacity-50"
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                onClick={handleAdd}
                disabled={isLoading}
              >
                {isLoading && <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>}
                {isLoading ? 'Adding...' : 'Add Outlet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedOutlet && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Edit Outlet</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Outlet Name
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.nama_outlet || ''}
                  onChange={(e) => setNewData({ ...newData, nama_outlet: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.lokasi || ''}
                  onChange={(e) => setNewData({ ...newData, lokasi: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Booking Price (IDR)
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.harga_dp || ''}
                  onChange={(e) => setNewData({ ...newData, harga_dp: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
                onClick={() => setShowEditModal(false)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                onClick={handleUpdate}
              >
                Update
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedOutlet && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Outlet Details</h2>
            
            <div className="space-y-3">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {getInitials(selectedOutlet.nama_outlet)}
                </div>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Outlet Name:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedOutlet.nama_outlet}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Location:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedOutlet.lokasi}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Booking Price:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{formatCurrency(selectedOutlet.harga_dp)}</span>
              </div>
              
              {selectedOutlet.total_floors && (
                <>
                  <div>
                    <span className="font-medium text-gray-700 dark:text-gray-300">Total Floors:</span>
                    <span className="ml-2 text-gray-900 dark:text-white">{selectedOutlet.total_floors}</span>
                  </div>
                  
                  <div>
                    <span className="font-medium text-gray-700 dark:text-gray-300">Seats per Floor:</span>
                    <span className="ml-2 text-gray-900 dark:text-white">{selectedOutlet.total_seats_per_floor}</span>
                  </div>
                </>
              )}
              
              {selectedOutlet.jumlah_meja && (
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">Total Tables:</span>
                  <span className="ml-2 text-gray-900 dark:text-white">{selectedOutlet.jumlah_meja}</span>
                </div>
              )}
              
              {selectedOutlet.barcode_wl && (
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">Barcode:</span>
                  <span className="ml-2 text-gray-900 dark:text-white">{selectedOutlet.barcode_wl}</span>
                </div>
              )}
              
              {/* Enhanced QR Code Display */}
              {selectedOutlet.qr_pict && (
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="text-center">
                    <span className="font-medium text-gray-700 dark:text-gray-300 block mb-2">QR Code:</span>
                    <div className="flex justify-center mb-3">
                      <img 
                        src={selectedOutlet.qr_pict} 
                        alt="QR Code" 
                        className="w-32 h-32 object-contain border border-gray-200 rounded-lg bg-white p-2" 
                      />
                    </div>
                    
                    {/* QR Code Data Display */}
                    <div className="text-xs text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-md p-2 border">
                      <div className="font-medium text-gray-700 dark:text-gray-300 mb-1">QR Contains:</div>
                      <div className="text-left">
                        <div>• Outlet: {selectedOutlet.nama_outlet}</div>
                        <div>• Source: From Mobile Loffee</div>
                      </div>
                    </div>
                    
                    {/* QR Actions */}
                    <div className="flex gap-2 mt-3 justify-center">
                      <button
                        className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors"
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = selectedOutlet.qr_pict!;
                          link.download = `QR-${selectedOutlet.nama_outlet}.png`;
                          link.click();
                        }}
                      >
                        Download QR
                      </button>
                      <button
                        className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors"
                        onClick={() => handleRegenerateQR(selectedOutlet)}
                        disabled={isGeneratingQR}
                      >
                        {isGeneratingQR ? "Generating..." : "Regenerate"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
              
              {/* If no QR code exists */}
              {!selectedOutlet.qr_pict && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <div className="text-sm font-medium text-yellow-800">No QR Code</div>
                      <div className="text-xs text-yellow-700">Generate QR code for this outlet</div>
                    </div>
                  </div>
                  <button
                    className="mt-2 px-3 py-1 text-xs bg-yellow-600 text-white rounded-md hover:bg-yellow-700 transition-colors"
                    onClick={() => handleRegenerateQR(selectedOutlet)}
                    disabled={isGeneratingQR}
                  >
                    {isGeneratingQR ? "Generating..." : "Generate QR Code"}
                  </button>
                </div>
              )}
              
              {selectedOutlet.file_bookmenu && (
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">Menu File:</span>
                  <a 
                    href={selectedOutlet.file_bookmenu} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="ml-2 text-blue-600 hover:text-blue-800 underline"
                  >
                    View Menu
                  </a>
                </div>
              )}
              
              {selectedOutlet.created_at && (
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">Created:</span>
                  <span className="ml-2 text-gray-900 dark:text-white">
                    {new Date(selectedOutlet.created_at).toLocaleDateString('id-ID', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              )}
            </div>
            
            <div className="flex justify-end mt-6">
              <button
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
                onClick={() => setShowDetailModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}