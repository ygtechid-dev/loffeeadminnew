import React, { useEffect, useState } from "react";
import { database } from "../../context/firebase";
import { ref, onValue, remove, update } from "firebase/database";

interface Admin {
  uid: string;
  namaLengkap: string;
  handphone: string;
  email: string;
  admin_role: string;
  password: string;
}

interface PasswordProtectionProps {
  onAuthenticated: () => void;
}

// Password Protection Component
const PasswordProtection: React.FC<PasswordProtectionProps> = ({ onAuthenticated }) => {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPinPrompt, setShowPinPrompt] = useState(false);

  useEffect(() => {
    const pin = prompt("Enter PIN to access Admin Management:");
    if (pin === "8343133") {
      setShowPinPrompt(true);
    } else {
      alert("Invalid PIN. Access denied.");
      window.history.back();
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    if (password === "LoffeeOfficial00") {
      sessionStorage.setItem('adminAccess', 'granted');
      onAuthenticated();
    } else {
      setError("Invalid password. Access denied.");
    }
    setIsLoading(false);
  };

  if (!showPinPrompt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Verifying PIN...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 bg-gradient-to-r from-red-600 to-orange-600 rounded-full flex items-center justify-center">
            <i className="fas fa-shield-alt text-white text-2xl"></i>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900 dark:text-white">
            Admin Area Access
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Please enter the admin password to continue
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-xl rounded-xl border border-gray-200 dark:border-gray-700">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                <div className="flex items-center">
                  <i className="fas fa-exclamation-triangle mr-2"></i>
                  {error}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="adminPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Admin Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <i className="fas fa-lock text-gray-400 text-sm"></i>
                </div>
                <input
                  id="adminPassword"
                  name="adminPassword"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none relative block w-full pl-10 pr-3 py-3 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 dark:bg-gray-700 transition-colors"
                  placeholder="Enter admin password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {isLoading ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  Verifying...
                </>
              ) : (
                <>
                  <i className="fas fa-unlock mr-2"></i>
                  Access Admin Area
                </>
              )}
            </button>
          </form>
        </div>

        <div className="text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            This area is restricted to authorized administrators only
          </p>
        </div>
      </div>
    </div>
  );
};

// Main Admin Management Component
export default function AdminManagementTable() {
  // State Management
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [filteredAdmins, setFilteredAdmins] = useState<Admin[]>([]);
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newData, setNewData] = useState<Partial<Admin>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  // Authentication Check
  useEffect(() => {
    const adminAccess = sessionStorage.getItem('adminAccess');
    if (adminAccess === 'granted') {
      setIsAuthenticated(true);
    }
  }, []);

  // Load Admin Data from Firebase
  useEffect(() => {
    if (isAuthenticated) {
      const adminRef = ref(database, "adminlogin");
      const unsubscribe = onValue(adminRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const adminList = Object.keys(data).map((key) => ({
            uid: key,
            ...data[key],
          }));
          console.log('admlist', adminList);
          
          setAdmins(adminList);
          setFilteredAdmins(adminList);
        } else {
          setAdmins([]);
          setFilteredAdmins([]);
        }
      });

      return () => unsubscribe();
    }
  }, [isAuthenticated]);

  // Show Password Protection if not authenticated
  if (!isAuthenticated) {
    return <PasswordProtection onAuthenticated={() => setIsAuthenticated(true)} />;
  }

  // Event Handlers
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value.toLowerCase();
    setSearchTerm(term);
    
    const filtered = admins.filter(admin =>
      admin.namaLengkap?.toLowerCase().includes(term) ||
      admin.handphone?.includes(term) ||
      admin.email?.toLowerCase().includes(term) ||
      admin.admin_role?.toLowerCase().includes(term)
    );
    setFilteredAdmins(filtered);
  };

  const exportToCSV = () => {
    setIsExporting(true);
    
    try {
      const headers = ['UID', 'Full Name', 'Phone Number', 'Email', 'Admin Role', 'Export Date'];
      const csvData = filteredAdmins.map(admin => [
        admin.uid || '',
        admin.namaLengkap || '',
        admin.handphone || '',
        admin.email || '',
        admin.admin_role || '',
        new Date().toLocaleDateString('id-ID')
      ]);

      const csvContent = [headers, ...csvData]
        .map(row => row.map(field => {
          const stringField = String(field);
          if (stringField.includes(',') || stringField.includes('"') || stringField.includes('\n')) {
            return '"' + stringField.replace(/"/g, '""') + '"';
          }
          return stringField;
        }).join(','))
        .join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      
      if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        
        const now = new Date();
        const timestamp = now.toISOString().slice(0, 19).replace(/:/g, '-');
        const filename = `admin_data_${timestamp}.csv`;
        
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        alert(`Data exported successfully! ${filteredAdmins.length} admins exported to ${filename}`);
      }
    } catch (error) {
      console.error('Error exporting data:', error);
      alert('Error exporting data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const exportFilteredData = () => {
    if (filteredAdmins.length === 0) {
      alert('No data to export. Please adjust your search criteria.');
      return;
    }
    exportToCSV();
  };

  const handleDelete = (uid: string) => {
    if (window.confirm("Are you sure you want to delete this admin?")) {
      const adminRef = ref(database, `adminlogin/${uid}`);
      remove(adminRef)
        .then(() => alert("Admin deleted successfully!"))
        .catch((error) => {
          console.error("Error deleting admin: ", error);
          alert("Error deleting admin. Please try again.");
        });
    }
  };

  const handleEdit = (admin: Admin) => {
    setSelectedAdmin(admin);
    setNewData({ 
      namaLengkap: admin.namaLengkap, 
      handphone: admin.handphone, 
      email: admin.email,
      admin_role: admin.admin_role,
      password: admin.password
    });
    setShowEditModal(true);
  };

  const handleAdd = () => {
    setNewData({
      namaLengkap: '',
      handphone: '',
      email: '',
      admin_role: 'Admin',
      password: ''
    });
    setShowAddModal(true);
  };

  const handleUpdate = () => {
    if (selectedAdmin) {
      let updateData = { ...newData };
      
      Object.keys(updateData).forEach(key => {
        if (updateData[key as keyof Admin] === undefined || updateData[key as keyof Admin] === null || updateData[key as keyof Admin] === '') {
          delete updateData[key as keyof Admin];
        }
      });
      
      const adminRef = ref(database, `adminlogin/${selectedAdmin.uid}`);
      update(adminRef, updateData)
        .then(() => {
          alert("Admin updated successfully!");
          setShowEditModal(false);
          setSelectedAdmin(null);
          setNewData({});
        })
        .catch((error) => {
          console.error("Error updating admin: ", error);
          alert("Error updating admin. Please try again.");
        });
    }
  };

  const handleCreate = () => {
    if (!newData.namaLengkap || !newData.email || !newData.handphone || !newData.password) {
      alert("Please fill in all required fields.");
      return;
    }

    let maxNumber = 0;
    admins.forEach(admin => {
      const match = admin.uid.match(/LOFFEEADM-(\d+)/);
      if (match) {
        const number = parseInt(match[1]);
        if (number > maxNumber) {
          maxNumber = number;
        }
      }
    });
    
    const newUid = `LOFFEEADM-${String(maxNumber + 1).padStart(6, '0')}`;
    const createData = { ...newData, uid: newUid };

    const adminRef = ref(database, `adminlogin/${newUid}`);
    update(adminRef, createData)
      .then(() => {
        alert("Admin created successfully!");
        setShowAddModal(false);
        setNewData({});
      })
      .catch((error) => {
        console.error("Error creating admin: ", error);
        alert("Error creating admin. Please try again.");
      });
  };

  const handleDetail = (admin: Admin) => {
    setSelectedAdmin(admin);
    setShowDetailModal(true);
  };

  // Utility Functions
  const getRoleBadgeColor = (role: string) => {
    switch (role?.toLowerCase()) {
      case 'superadmin':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'admin':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'kasir':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const Badge: React.FC<{ children: React.ReactNode; className?: string }> = ({ 
    children, 
    className = "" 
  }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  );

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-4">
          <div className="flex items-center">
            <i className="fas fa-exclamation-triangle text-red-600 dark:text-red-400 mr-2"></i>
            <p className="text-red-800 dark:text-red-300 text-sm font-medium">
              <strong>Restricted Area:</strong> You are accessing the Admin Management system. All actions are logged and monitored.
            </p>
          </div>
        </div>
        
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Admin Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage administrator accounts and permissions
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <button
          onClick={handleAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center gap-2"
        >
          <i className="fas fa-plus"></i>
          Add New Admin
        </button>

        <button
          onClick={exportFilteredData}
          disabled={isExporting || admins.length === 0}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isExporting ? (
            <>
              <i className="fas fa-spinner fa-spin"></i>
              Exporting...
            </>
          ) : (
            <>
              <i className="fas fa-download"></i>
              Export CSV
            </>
          )}
        </button>

        <input
          type="text"
          placeholder="Search by name, phone, email, or role..."
          value={searchTerm}
          onChange={handleSearch}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <i className="fas fa-users-cog text-blue-600 dark:text-blue-400"></i>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Admins</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{admins.length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 dark:bg-red-900 rounded-lg">
              <i className="fas fa-crown text-red-600 dark:text-red-400"></i>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Super Admins</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {admins.filter(admin => admin.admin_role === 'Superadmin').length}
              </p>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
              <i className="fas fa-filter text-green-600 dark:text-green-400"></i>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Filtered Results</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{filteredAdmins.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Admin
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  UID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
              {filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    {admins.length === 0 ? (
                      <div>
                        <i className="fas fa-database text-4xl mb-4 text-gray-300"></i>
                        <p className="text-lg font-medium">No admin data found</p>
                        <p className="text-sm">Check your Firebase connection and adminlogin collection</p>
                      </div>
                    ) : searchTerm ? (
                      'No admins found matching your search criteria'
                    ) : (
                      'Loading admin data...'
                    )}
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((admin) => (
                  <tr key={admin.uid} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-orange-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                          {getInitials(admin.namaLengkap || 'AD')}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {admin.namaLengkap || 'Unknown'}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            Administrator
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm text-gray-900 dark:text-white">
                          {admin.handphone || 'N/A'}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {admin.email || 'N/A'}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge className={getRoleBadgeColor(admin.admin_role)}>
                        {admin.admin_role || 'Unknown'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 dark:text-white font-mono">
                        {admin.uid}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex gap-2">
                        <button
                          className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 transition-colors"
                          onClick={() => handleEdit(admin)}
                        >
                          Edit
                        </button>
                        <button
                          className="px-3 py-1 text-xs font-medium text-green-600 bg-green-50 rounded-md hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40 transition-colors"
                          onClick={() => handleDetail(admin)}
                        >
                          Detail
                        </button>
                        <button
                          className="px-3 py-1 text-xs font-medium text-red-600 bg-red-50 rounded-md hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40 transition-colors"
                          onClick={() => handleDelete(admin.uid)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Add New Admin</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.namaLengkap || ''}
                  onChange={(e) => setNewData({ ...newData, namaLengkap: e.target.value })}
                  placeholder="Enter full name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.handphone || ''}
                  onChange={(e) => setNewData({ ...newData, handphone: e.target.value })}
                  placeholder="Enter phone number"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.email || ''}
                  onChange={(e) => setNewData({ ...newData, email: e.target.value })}
                  placeholder="Enter email address"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Admin Role *
                </label>
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.admin_role || ''}
                  onChange={(e) => setNewData({ ...newData, admin_role: e.target.value })}
                >
                  <option value="Admin">Admin</option>
                  <option value="Superadmin">Superadmin</option>
                  <option value="Kasir">Kasir</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.password || ''}
                  onChange={(e) => setNewData({ ...newData, password: e.target.value })}
                  placeholder="Enter password"
                />
              </div>
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                onClick={handleCreate}
              >
                Create Admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedAdmin && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Edit Admin</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.namaLengkap || ''}
                  onChange={(e) => setNewData({ ...newData, namaLengkap: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.handphone || ''}
                  onChange={(e) => setNewData({ ...newData, handphone: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.email || ''}
                  onChange={(e) => setNewData({ ...newData, email: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Admin Role
                </label>
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.admin_role || ''}
                  onChange={(e) => setNewData({ ...newData, admin_role: e.target.value })}
                >
                  <option value="Admin">Admin</option>
                  <option value="Superadmin">Superadmin</option>
                  <option value="Kasir">Kasir</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.password || ''}
                  onChange={(e) => setNewData({ ...newData, password: e.target.value })}
                  placeholder="Enter new password (optional)"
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
      {showDetailModal && selectedAdmin && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Admin Details</h2>
            
            <div className="space-y-3">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-orange-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {getInitials(selectedAdmin.namaLengkap || 'AD')}
                </div>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">UID:</span>
                <span className="ml-2 text-gray-900 dark:text-white font-mono">{selectedAdmin.uid}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Full Name:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedAdmin.namaLengkap || 'N/A'}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Phone:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedAdmin.handphone || 'N/A'}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Email:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedAdmin.email || 'N/A'}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Role:</span>
                <span className="ml-2">
                  <Badge className={getRoleBadgeColor(selectedAdmin.admin_role)}>
                    {selectedAdmin.admin_role || 'Unknown'}
                  </Badge>
                </span>
              </div>

              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Password:</span>
                <span className="ml-2 text-gray-500 dark:text-gray-400">
                  {'•'.repeat(selectedAdmin.password?.length || 8)}
                </span>
              </div>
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