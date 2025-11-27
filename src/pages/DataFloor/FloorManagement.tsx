import {
  get,
  onValue,
  ref,
  set,
  update
} from "firebase/database";
import React, { useCallback, useEffect, useState } from "react";
import { database } from "../../context/firebase";

// Types
interface Seat {
  seat_id: number;
  status: "available" | "booked" | "maintenance";
}

interface Floor {
  floor_id: number;
  id_outlet: number;
  seats: Seat[];
}

interface FloorData {
  id: string;
  date: string;
  name: string;
  floors: Floor[];
}

interface Outlet {
  id_outlet: number;
  nama_outlet: string;
  total_floors: number;
  total_seats_per_floor: number;
}

interface FormData {
  date: string;
  end_date: string;
  id_outlet: number;
  floors: number;
  seats: number;
  id?: string;
}

const FloorManagement = () => {
  // State Management
  const [floorData, setFloorData] = useState<FloorData[]>([]);
  const [filteredFloors, setFilteredFloors] = useState<FloorData[]>([]);
  const [outletList, setOutletList] = useState<Outlet[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState<number | "">("");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSeatModal, setShowSeatModal] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState<FormData>({
    date: "",
    end_date: "",
    id_outlet: 0,
    floors: 1,
    seats: 10,
  });
  
  // Seat Modal State
  const [selectedSeat, setSelectedSeat] = useState<{
    floorsIndex: number;
    floorIndex: number;
    seatIndex: number;
    floorData: FloorData;
    seat: Seat;
  } | null>(null);

  // Notification State
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  // ===================================
  // FIREBASE DATA LOADING
  // ===================================

  useEffect(() => {
    loadFloorData();
    loadOutletData();
  }, []);

  const loadFloorData = () => {
    const floorRef = ref(database, "floorByDates");
    onValue(floorRef, (snapshot) => {
      const data = snapshot.val();
      const floorArray = data ? Object.values(data) : [];
      setFloorData(floorArray as FloorData[]);
      setFilteredFloors(floorArray as FloorData[]);
    });
  };

  const loadOutletData = () => {
    const outletRef = ref(database, "outletsetting");
    onValue(outletRef, (snapshot) => {
      const data = snapshot.val();
      setOutletList(data || []);
    });
  };

  // ===================================
  // FILTERING & SEARCH
  // ===================================

  useEffect(() => {
    applyFilters();
  }, [floorData, selectedDate, selectedOutlet, searchTerm]);

  const applyFilters = useCallback(() => {
    let filtered = [...floorData];

    // Date filter
    if (selectedDate) {
      const [year, month, day] = selectedDate.split("-");
      const formattedDate = `${day}-${month}-${year}`;
      filtered = filtered.filter(floor => floor.date === formattedDate);
    }

    // Outlet filter
    if (selectedOutlet) {
      filtered = filtered.filter(floor => 
        floor.floors.some(f => f.id_outlet === selectedOutlet)
      );
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(floor =>
        floor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        floor.date.includes(searchTerm)
      );
    }

    setFilteredFloors(filtered);
  }, [floorData, selectedDate, selectedOutlet, searchTerm]);

  // ===================================
  // FIREBASE FILTER BY DATE
  // ===================================
  
  const handleFilterByDate = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.value;
    setSelectedDate(selected);

    if (!selected) {
      setFilteredFloors(floorData);
      return;
    }

    const [year, month, day] = selected.split("-");
    const formattedDate = `${day}-${month}-${year}`;

    const floorRef = ref(database, "floorByDates");

    try {
      const snapshot = await get(floorRef);
      if (snapshot.exists()) {
        const data = snapshot.val();
        const dataArray = Object.values(data) as FloorData[];
        const filteredData = dataArray.filter((entry) => entry.date === formattedDate);
        setFilteredFloors(filteredData);
      } else {
        setFilteredFloors([]);
      }
    } catch (error) {
      console.error("Error finding data by date:", error);
      showNotification("Error filtering data by date", "error");
    }
  };

  // ===================================
  // UTILITY FUNCTIONS
  // ===================================

  const showNotification = (message: string, type: "success" | "error" | "info" = "info") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const formatDate = (dateString: string) => {
    const [day, month, year] = dateString.split("-");
    const date = new Date(`${year}-${month}-${day}`);
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getOutletById = (id_outlet: number) => {
    return outletList.find(outlet => outlet.id_outlet === id_outlet);
  };

  const calculateSeatStats = (floors: Floor[]) => {
    // Add safety check for floors array
    if (!floors || !Array.isArray(floors)) {
      return { totalSeats: 0, bookedSeats: 0, availableSeats: 0, occupancyRate: 0 };
    }

    const totalSeats = floors.reduce((total, floor) => {
      return total + (floor.seats ? floor.seats.length : 0);
    }, 0);
    
    const bookedSeats = floors.reduce((total, floor) => {
      if (!floor.seats || !Array.isArray(floor.seats)) return total;
      return total + floor.seats.filter(seat => seat.status === "booked").length;
    }, 0);
    
    const availableSeats = totalSeats - bookedSeats;
    const occupancyRate = totalSeats > 0 ? (bookedSeats / totalSeats) * 100 : 0;

    return { totalSeats, bookedSeats, availableSeats, occupancyRate };
  };

  // ===================================
  // FIREBASE SEAT MANAGEMENT
  // ===================================

  const handleSeatClick = (floorData: FloorData, floorsIndex: number, floorIndex: number, seatIndex: number) => {
    const seat = floorData.floors[floorIndex].seats[seatIndex];
    setSelectedSeat({ floorsIndex, floorIndex, seatIndex, floorData, seat });
    setShowSeatModal(true);
  };

  const updateSeatStatus = async (newStatus: "available" | "booked" | "maintenance") => {
  if (!selectedSeat) return;

  setLoading(true);
  try {
    const { floorsIndex, floorIndex, seatIndex, floorData } = selectedSeat;
    const updatedFloors = { ...floorData };
    
    const targetFloor = updatedFloors.floors[floorIndex];
    if (!targetFloor || !targetFloor.seats[seatIndex]) {
      throw new Error("Invalid floor or seat index.");
    }

    const targetSeat = targetFloor.seats[seatIndex];
    targetSeat.status = newStatus;

    // ← Langsung buat object tanpa deklarasi kosong
    await update(ref(database), {
      [`floorByDates/${floorsIndex}`]: updatedFloors
    });
    
    setShowSeatModal(false);
    setSelectedSeat(null);
    showNotification(`Seat ${targetSeat.seat_id} status updated to ${newStatus}`, "success");
    
  } catch (error) {
    console.error("Error updating seat status:", error);
    showNotification("Error updating seat status", "error");
  } finally {
    setLoading(false);
  }
};

const bulkUpdateSeats = async (floorData: FloorData, newStatus: "available" | "booked") => {
  setLoading(true);
  try {
    const floorsIndex = floorData.id;
    const updatedFloors = { ...floorData };
    
    updatedFloors.floors.forEach(floor => {
      floor.seats.forEach(seat => {
        if (seat.status !== "maintenance") {
          seat.status = newStatus;
        }
      });
    });

    // ← Langsung buat object, hapus deklarasi kosong
    await update(ref(database), {
      [`floorByDates/${floorsIndex}`]: updatedFloors
    });
    
    showNotification(`All seats updated to ${newStatus}`, "success");
    
  } catch (error) {
    console.error("Error updating seats:", error);
    showNotification("Error updating seats", "error");
  } finally {
    setLoading(false);
  }
};

  // ===================================
  // FIREBASE OUTLET DATA FETCHING
  // ===================================

  const handleGetOutletFloorsById = async (id_outlet: number) => {
    const dbRef = ref(database, "outletsetting");

    try {
      const snapshot = await get(dbRef);

      if (snapshot.exists()) {
        const outlets = snapshot.val();
        const outlet = outlets.find((outlet: Outlet) => outlet.id_outlet === Number(id_outlet));
        
        if (!outlet) {
          console.log(`Outlet with id_outlet ${id_outlet} not found.`);
          return { total_floors: 1, total_seats_per_floor: 10 };
        }

        return {
          total_floors: outlet.total_floors || 1,
          total_seats_per_floor: outlet.total_seats_per_floor || 10
        };
      } else {
        console.log("No data available");
        return { total_floors: 1, total_seats_per_floor: 10 };
      }
    } catch (error) {
      console.error("Error fetching outlet data:", error);
      return { total_floors: 1, total_seats_per_floor: 10 };
    }
  };

  // ===================================
  // FORM HANDLING
  // ===================================

  const handleFormChange = async (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    if (name === "id_outlet") {
      const { total_floors, total_seats_per_floor } = await handleGetOutletFloorsById(Number(value));
      setFormData(prev => ({
        ...prev,
        [name]: Number(value),
        floors: total_floors,
        seats: total_seats_per_floor,
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const openAddModal = () => {
    setFormData({
      date: "",
      end_date: "",
      id_outlet: 0,
      floors: 1,
      seats: 10,
    });
    setIsEditMode(false);
    setShowAddModal(true);
  };

  const openEditModal = (floorData: FloorData) => {
    const [day, month, year] = floorData.date.split("-");
    setFormData({
      date: `${year}-${month}-${day}`,
      end_date: "",
      id_outlet: floorData.floors[0]?.id_outlet || 0,
      floors: floorData.floors.length,
      seats: floorData.floors[0]?.seats.length || 0,
      id: floorData.id,
    });
    setIsEditMode(true);
    setShowAddModal(true);
  };

  // ===================================
  // FIREBASE SAVE DATA
  // ===================================

  const saveFloorData = async () => {
    const { date, end_date, id_outlet, floors, seats } = formData;

    if (!date || !id_outlet || !floors || !seats) {
      showNotification("Please fill all required fields", "error");
      return;
    }

    if (!isEditMode && !end_date) {
      showNotification("End date is required for new entries", "error");
      return;
    }

    setLoading(true);
    try {
      const outlet = getOutletById(id_outlet);
      if (!outlet) {
        showNotification("Invalid outlet selected", "error");
        return;
      }

      if (isEditMode) {
        await handleEdit();
      } else {
        await handleSaveNewData();
      }

      setShowAddModal(false);
    } catch (error) {
      console.error("Error saving floor data:", error);
      showNotification("Error saving floor data", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    const { date, id_outlet, floors, seats, id } = formData;
    const formattedDate = date.split("-").reverse().join("-");

    const outlet = getOutletById(id_outlet);
    const outletName = outlet?.nama_outlet || "Unknown Outlet";

    const existingDateData = floorData.findIndex((floor) => floor.id === id);

    const updatedFloors = Array.from({ length: floors }, (_, floorIndex) => ({
      floor_id: floorIndex + 1,
      id_outlet: Number(id_outlet),
      seats: Array.from({ length: seats }, (_, seatIndex) => ({
        seat_id: seatIndex + 1,
        status: "available" as const,
      })),
    }));

    const updatedEntry = {
      ...floorData[existingDateData],
      date: formattedDate,
      floors: updatedFloors,
      name: outletName,
    };

    const existingEntryRef = ref(database, `floorByDates/${existingDateData}`);
    
    try {
      await set(existingEntryRef, updatedEntry);
      setFormData({
        date: "",
        end_date: "",
        id_outlet: 0,
        floors: 1,
        seats: 10,
      });
      showNotification("Floor data updated successfully!", "success");
    } catch (error) {
      console.error("Error updating data:", error);
      throw error;
    }
  };

  const handleSaveNewData = async () => {
    const { date, end_date, id_outlet, floors, seats } = formData;

    const outlet = getOutletById(id_outlet);
    const outletName = outlet?.nama_outlet || "Unknown Outlet";

    const getDateRange = (start: string, end: string) => {
      const dateArray = [];
      let currentDate = new Date(start);
      const endDate = new Date(end);

      while (currentDate <= endDate) {
        const formattedDate = currentDate.toISOString().split("T")[0];
        dateArray.push(formattedDate);
        currentDate.setDate(currentDate.getDate() + 1);
      }
      return dateArray;
    };

    const dateRangeArray = getDateRange(date, end_date);

    try {
      for (let index = 0; index < dateRangeArray.length; index++) {
        const currentFormattedDate = dateRangeArray[index];
        const formattedStartDate = currentFormattedDate.split("-").reverse().join("-");
        
        const existingDateData = floorData.findIndex(
          (floor) => floor.date === formattedStartDate
        );

        if (existingDateData === -1) {
          const newFloors = Array.from({ length: floors }, (_, floorIndex) => ({
            floor_id: floorIndex + 1,
            id_outlet: Number(id_outlet),
            seats: Array.from({ length: seats }, (_, seatIndex) => ({
              seat_id: seatIndex + 1,
              status: "available" as const,
            })),
          }));

          const newEntry = {
            date: formattedStartDate,
            floors: newFloors,
            id: (floorData.length + index).toString(),
            name: outletName,
          };

          const newEntryRef = ref(database, `floorByDates/${floorData.length + index}`);
          await set(newEntryRef, newEntry);
        }
      }

      setFormData({
        date: "",
        end_date: "",
        id_outlet: 0,
        floors: 1,
        seats: 10,
      });
      showNotification("New floor data added successfully!", "success");
    } catch (error) {
      console.error("Error adding data:", error);
      throw error;
    }
  };

  // ===================================
  // COMPONENT RENDERS
  // ===================================

  const getSeatColor = (status: string) => {
    switch (status) {
      case "booked": return "bg-red-500 hover:bg-red-600 text-white";
      case "maintenance": return "bg-yellow-500 hover:bg-yellow-600 text-white";
      default: return "bg-green-500 hover:bg-green-600 text-white";
    }
  };

  const Notification = () => {
    if (!notification) return null;

    const bgColor = {
      success: "bg-green-100 border-green-500 text-green-700",
      error: "bg-red-100 border-red-500 text-red-700",
      info: "bg-blue-100 border-blue-500 text-blue-700"
    };

    return (
      <div className={`fixed top-4 right-4 z-50 border-l-4 p-4 rounded shadow-lg ${bgColor[notification.type]}`}>
        <div className="flex items-center">
          <i className={`fas fa-${notification.type === 'success' ? 'check-circle' : notification.type === 'error' ? 'exclamation-circle' : 'info-circle'} mr-2`}></i>
          {notification.message}
        </div>
      </div>
    );
  };

  const StatsCard = ({ title, value, subtitle, color }: {
    title: string;
    value: string | number;
    subtitle?: string;
    color: string;
  }) => (
    <div className="bg-white rounded-lg shadow p-4 border-l-4" style={{ borderLeftColor: color }}>
      <h3 className="text-sm font-medium text-gray-500">{title}</h3>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {subtitle && <p className="text-sm text-gray-600">{subtitle}</p>}
    </div>
  );

  const totalStats = filteredFloors.reduce((acc, floor) => {
    // Add safety check for floor data
    if (!floor || !floor.floors) {
      return acc;
    }
    
    const stats = calculateSeatStats(floor.floors);
    acc.totalSeats += stats.totalSeats;
    acc.bookedSeats += stats.bookedSeats;
    acc.availableSeats += stats.availableSeats;
    return acc;
  }, { totalSeats: 0, bookedSeats: 0, availableSeats: 0 });

  const overallOccupancy = totalStats.totalSeats > 0 ? (totalStats.bookedSeats / totalStats.totalSeats) * 100 : 0;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <Notification />
      
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Floor & Seat Management</h1>
        <p className="text-gray-600">Manage floor layouts and seat availability across all outlets</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <StatsCard 
          title="Total Seats" 
          value={totalStats.totalSeats} 
          color="#3B82F6" 
        />
        <StatsCard 
          title="Available Seats" 
          value={totalStats.availableSeats} 
          color="#10B981" 
        />
        <StatsCard 
          title="Booked Seats" 
          value={totalStats.bookedSeats} 
          color="#EF4444" 
        />
        <StatsCard 
          title="Occupancy Rate" 
          value={`${overallOccupancy.toFixed(1)}%`} 
          color="#8B5CF6" 
        />
      </div>

      {/* Filters & Actions */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={handleFilterByDate}
                className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Outlet</label>
              <select
                value={selectedOutlet}
                onChange={(e) => setSelectedOutlet(e.target.value ? Number(e.target.value) : "")}
                className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Outlets</option>
                {outletList.map(outlet => (
                  <option key={outlet.id_outlet} value={outlet.id_outlet}>
                    {outlet.nama_outlet}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <input
                type="text"
                placeholder="Search floors..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => {
                setSelectedDate("");
                setSelectedOutlet("");
                setSearchTerm("");
              }}
              className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
            >
              <i className="fas fa-refresh mr-2"></i>
              Clear Filters
            </button>
            
            <button
              onClick={openAddModal}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
              disabled={loading}
            >
              <i className="fas fa-plus mr-2"></i>
              Add Floor Data
            </button>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-8">
          <i className="fas fa-spinner fa-spin text-2xl text-blue-500"></i>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      )}

      {/* Floor Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {filteredFloors.map((floorData, floorsIndex) => {
          // Add safety check for floorData
          if (!floorData || !floorData.floors || !Array.isArray(floorData.floors)) {
            return null;
          }

          const stats = calculateSeatStats(floorData.floors);
          
          return (
            <div key={floorData.id} className="bg-white rounded-lg shadow-lg overflow-hidden">
              {/* Card Header */}
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-semibold">{floorData.name}</h3>
                    <p className="text-blue-100">{formatDate(floorData.date)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditModal(floorData)}
                      className="p-2 bg-blue-500 hover:bg-blue-600 rounded-md transition-colors"
                      title="Edit Floor"
                    >
                      <i className="fas fa-edit"></i>
                    </button>
                    <div className="text-right">
                      <p className="text-sm">Occupancy</p>
                      <p className="text-xl font-bold">{stats.occupancyRate.toFixed(1)}%</p>
                    </div>
                  </div>
                </div>
                
                {/* Stats Bar */}
                <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
                  <div className="text-center">
                    <p className="text-blue-100">Total</p>
                    <p className="font-semibold">{stats.totalSeats}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-blue-100">Available</p>
                    <p className="font-semibold text-green-300">{stats.availableSeats}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-blue-100">Booked</p>
                    <p className="font-semibold text-red-300">{stats.bookedSeats}</p>
                  </div>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4">
                {/* Bulk Actions */}
                <div className="flex justify-between items-center mb-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => bulkUpdateSeats(floorData, "available")}
                      className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors"
                      disabled={loading}
                    >
                      <i className="fas fa-check mr-1"></i>
                      Mark All Available
                    </button>
                    <button
                      onClick={() => bulkUpdateSeats(floorData, "booked")}
                      className="px-3 py-1 text-xs bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors"
                      disabled={loading}
                    >
                      <i className="fas fa-times mr-1"></i>
                      Mark All Booked
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-4 text-xs">
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 bg-green-500 rounded"></div>
                      <span>Available</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 bg-red-500 rounded"></div>
                      <span>Booked</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 bg-yellow-500 rounded"></div>
                      <span>Maintenance</span>
                    </div>
                  </div>
                </div>

                {/* Floors */}
                {floorData.floors.map((floor, floorIndex) => (
                  <div key={floor.floor_id} className="mb-4 last:mb-0">
                    <h4 className="font-semibold text-gray-700 mb-2 flex items-center">
                      <i className="fas fa-building mr-2"></i>
                      Floor {floor.floor_id}
                    </h4>
                    
                    {/* Seats Grid */}
                    <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2">
                      {floor.seats.map((seat, seatIndex) => (
                        <button
                          key={seat.seat_id}
                          onClick={() => handleSeatClick(floorData, floorsIndex, floorIndex, seatIndex)}
                          className={`
                            aspect-square rounded-md text-xs font-medium transition-all duration-200 
                            transform hover:scale-105 flex items-center justify-center
                            ${getSeatColor(seat.status)}
                            ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                          `}
                          disabled={loading}
                          title={`Seat ${seat.seat_id} - ${seat.status}`}
                        >
                          {seat.seat_id}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {!loading && filteredFloors.length === 0 && (
        <div className="text-center py-12">
          <i className="fas fa-building text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No floor data found</h3>
          <p className="text-gray-600 mb-4">
            {floorData.length === 0 
              ? "Get started by adding your first floor configuration."
              : "Try adjusting your filters or search terms."
            }
          </p>
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            <i className="fas fa-plus mr-2"></i>
            Add Floor Data
          </button>
        </div>
      )}

      {/* Add/Edit Floor Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {isEditMode ? 'Edit Floor Data' : 'Add New Floor Data'}
                </h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleFormChange}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                {!isEditMode && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      End Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      name="end_date"
                      value={formData.end_date}
                      onChange={handleFormChange}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Outlet <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="id_outlet"
                    value={formData.id_outlet}
                    onChange={handleFormChange}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value={0}>Choose outlet</option>
                    {outletList.map((outlet) => (
                      <option key={outlet.id_outlet} value={outlet.id_outlet}>
                        {outlet.nama_outlet}
                      </option>
                    ))}
                  </select>
                </div>

                {isEditMode && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Number of Floors <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="floors"
                        value={formData.floors}
                        onChange={handleFormChange}
                        min="1"
                        max="10"
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Seats per Floor <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="seats"
                        value={formData.seats}
                        onChange={handleFormChange}
                        min="1"
                        max="50"
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        required
                      />
                    </div>
                  </>
                )}

                {formData.id_outlet > 0 && !isEditMode && (
                  <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                    <h4 className="text-sm font-medium text-blue-900 mb-1">Outlet Configuration</h4>
                    <p className="text-sm text-blue-700">
                      Floors: {formData.floors} | Seats per Floor: {formData.seats}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  onClick={saveFloorData}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
                  disabled={loading}
                >
                  {loading && <i className="fas fa-spinner fa-spin mr-2"></i>}
                  {isEditMode ? 'Update' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Seat Status Modal */}
      {showSeatModal && selectedSeat && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Manage Seat {selectedSeat.seat.seat_id}
                </h3>
                <button
                  onClick={() => setShowSeatModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="text-center mb-6">
                <div className={`w-16 h-16 mx-auto rounded-lg flex items-center justify-center text-white text-lg font-bold mb-2 ${getSeatColor(selectedSeat.seat.status)}`}>
                  {selectedSeat.seat.seat_id}
                </div>
                <p className="text-sm text-gray-600">
                  Current Status: <span className="font-medium capitalize">{selectedSeat.seat.status}</span>
                </p>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => updateSeatStatus("available")}
                  className="w-full py-3 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors flex items-center justify-center"
                  disabled={loading || selectedSeat.seat.status === "available"}
                >
                  <i className="fas fa-check mr-2"></i>
                  Mark as Available
                </button>
                
                <button
                  onClick={() => updateSeatStatus("booked")}
                  className="w-full py-3 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors flex items-center justify-center"
                  disabled={loading || selectedSeat.seat.status === "booked"}
                >
                  <i className="fas fa-user mr-2"></i>
                  Mark as Booked
                </button>
                
                <button
                  onClick={() => updateSeatStatus("maintenance")}
                  className="w-full py-3 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 transition-colors flex items-center justify-center"
                  disabled={loading || selectedSeat.seat.status === "maintenance"}
                >
                  <i className="fas fa-tools mr-2"></i>
                  Mark as Maintenance
                </button>
              </div>

              <div className="flex justify-center mt-4">
                <button
                  onClick={() => setShowSeatModal(false)}
                  className="px-6 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                  disabled={loading}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FloorManagement;