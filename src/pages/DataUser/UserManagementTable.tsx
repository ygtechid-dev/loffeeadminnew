import React, { useEffect, useState } from "react";
import { database } from "../../context/firebase";
import { ref, onValue, remove, update } from "firebase/database";
import { useAuth } from "../../context/AuthContext";

interface User {
  uid: string;
  namaLengkap: string;
  handphone: string;
  email: string;
  address: string;
  membership_status: string;
  password: string;
  point_member: number;
  point_wallet: number;
  gender?: string;        // baru
  birth_date?: string;    // baru
}

interface MembershipCard {
  id: string;
  level: string;
  minpoint: number;
  maxpoint: number;
}

export default function UserManagementTable() {
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [membershipCards, setMembershipCards] = useState<{ [key: string]: MembershipCard }>({});
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [newData, setNewData] = useState<Partial<User>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const { user: authUser, logout } = useAuth();

const [purchaseAmount, setPurchaseAmount] = useState('');
const [showPointModal, setShowPointModal] = useState(false);

  const [levelUpgradeWarning, setLevelUpgradeWarning] = useState<{
    show: boolean;
    currentLevel: string;
    newLevel: string;
    points: number;
  } | null>(null);

  useEffect(() => {
    const userRef = ref(database, "userlogin");
    onValue(userRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const userList = Object.keys(data).map((key) => ({
          uid: key,
          ...data[key],
        }));
        setUsers(userList);
        setFilteredUsers(userList);
      }
    });





    // Load membership cards for level calculation
    const cardsRef = ref(database, "membership_card");
    onValue(cardsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setMembershipCards(data);
      }
    });
  }, []);

  // Function to determine membership level based on points
  const calculateMembershipLevel = (points: number): string => {
    const cards = Object.values(membershipCards);
    
    // Sort cards by minpoint to find the appropriate level
    const sortedCards = cards.sort((a, b) => a.minpoint - b.minpoint);
    
    let appropriateLevel = "Silver"; // Default level
    
    for (const card of sortedCards) {
      if (points >= card.minpoint && points <= card.maxpoint) {
        appropriateLevel = card.level;
        break;
      }
    }
    
    return appropriateLevel;
  };

  // Function to check if level should be upgraded
  const checkLevelUpgrade = (currentLevel: string, newPoints: number): string | null => {
    const newLevel = calculateMembershipLevel(newPoints);
    
    // Define level hierarchy
    const levelHierarchy = {
      "Silver": 1,
      "Gold": 2,
      "Platinum": 3,
      "TemanLoffee": 4

    };
    
    const currentLevelRank = levelHierarchy[currentLevel as keyof typeof levelHierarchy] || 1;
    const newLevelRank = levelHierarchy[newLevel as keyof typeof levelHierarchy] || 1;
    
    // Only upgrade, never downgrade automatically
    if (newLevelRank > currentLevelRank) {
      return newLevel;
    }
    
    return null;
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value.toLowerCase();
    setSearchTerm(term);
    
    const filtered = users.filter(user =>
      user.namaLengkap.toLowerCase().includes(term) ||
      user.handphone.includes(term) ||
      user.email.toLowerCase().includes(term)
    );
    setFilteredUsers(filtered);
  };

  // Export to CSV function
  const exportToCSV = () => {
    setIsExporting(true);
    
    try {
      // Define CSV headers
      const headers = [
        'UID',
        'Full Name',
        'Phone Number',
        'Email',
        'Address',
        'Membership Status',
        'Member Points',
        'Wallet Points',
        'Export Date'
      ];

      // Convert data to CSV format
      const csvData = filteredUsers.map(user => [
        user.uid || '',
        user.namaLengkap || '',
        user.handphone || '',
        user.email || '',
        user.address || '',
        user.membership_status || '',
        user.point_member || 0,
        user.point_wallet || 0,
        new Date().toLocaleDateString('id-ID')
      ]);

      // Combine headers and data
      const csvContent = [headers, ...csvData]
        .map(row => row.map(field => {
          // Escape quotes and wrap in quotes if contains comma or quotes
          const stringField = String(field);
          if (stringField.includes(',') || stringField.includes('"') || stringField.includes('\n')) {
            return '"' + stringField.replace(/"/g, '""') + '"';
          }
          return stringField;
        }).join(','))
        .join('\n');

      // Create and download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      
      if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        
        // Generate filename with current date and time
        const now = new Date();
        const timestamp = now.toISOString().slice(0, 19).replace(/:/g, '-');
        const filename = `user_data_${timestamp}.csv`;
        
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Success message
        alert(`Data exported successfully! ${filteredUsers.length} users exported to ${filename}`);
      }
    } catch (error) {
      console.error('Error exporting data:', error);
      alert('Error exporting data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // Export filtered data only
  const exportFilteredData = () => {
    if (filteredUsers.length === 0) {
      alert('No data to export. Please adjust your search criteria.');
      return;
    }
    
    if (searchTerm && filteredUsers.length !== users.length) {
      if (window.confirm(`Export ${filteredUsers.length} filtered users instead of all ${users.length} users?`)) {
        exportToCSV();
      }
    } else {
      exportToCSV();
    }
  };

  const handleNumberInput = (value: string, setter: (val: number) => void) => {
    // Remove leading zeros and convert to number
    const cleanValue = value.replace(/^0+/, '') || '0';
    const numValue = parseInt(cleanValue);
    setter(isNaN(numValue) ? 0 : numValue);
  };

  const formatNumberDisplay = (value: number | undefined) => {
    // Return the value as string, including 0
    if (value === undefined || value === null) return '';
    return value.toString();
  };

  const handleDelete = (uid: string) => {
    if (window.confirm("Are you sure you want to delete this user?")) {
      const userRef = ref(database, `userlogin/${uid}`);
      remove(userRef)
        .then(() => {
          alert("User deleted successfully!");
        })
        .catch((error) => {
          console.error("Error deleting user: ", error);
        });
    }
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    setNewData({ 
      namaLengkap: user.namaLengkap, 
      handphone: user.handphone, 
      membership_status: user.membership_status,
      address: user.address,
      email: user.email,
      password: user.password,
      point_member: user.point_member,
      point_wallet: user.point_wallet,
      gender: user.gender,
      birth_date: user.birth_date
    });
    setLevelUpgradeWarning(null); // Clear any previous warnings
    setShowEditModal(true);
  };

  // Enhanced handleUpdate with level upgrade check
  const handleUpdate = () => {
    if (selectedUser) {
      const newPoints = newData.point_member || 0;
      const currentLevel = selectedUser.membership_status;
      
      // Check if level should be upgraded only if membership cards are loaded
      if (Object.keys(membershipCards).length > 0) {
        const suggestedLevel = checkLevelUpgrade(currentLevel, newPoints);
        
        if (suggestedLevel && suggestedLevel !== currentLevel) {
          // Close edit modal first, then show upgrade warning modal
          setShowEditModal(false);
          
          // Show warning modal for level upgrade with slight delay to ensure smooth transition
          setTimeout(() => {
            setLevelUpgradeWarning({
              show: true,
              currentLevel: currentLevel,
              newLevel: suggestedLevel,
              points: newPoints
            });
          }, 150);
          return;
        }
      }
      
      // Proceed with normal update
      proceedWithUpdate();
    }
  };

  const proceedWithUpdate = (upgradeLevel: boolean = false) => {
    if (selectedUser) {
      let updateData = { ...newData };
      
      // Remove undefined/null values and ensure proper data types
      Object.keys(updateData).forEach(key => {
        if (updateData[key as keyof User] === undefined || updateData[key as keyof User] === null) {
          delete updateData[key as keyof User];
        }
      });
      
      if (upgradeLevel && levelUpgradeWarning) {
        updateData.membership_status = levelUpgradeWarning.newLevel;
      }
      
      const userRef = ref(database, `userlogin/${selectedUser.uid}`);
      update(userRef, updateData)
        .then(() => {
          const message = upgradeLevel 
            ? `User updated successfully! Membership level upgraded to ${levelUpgradeWarning?.newLevel}!`
            : "User updated successfully!";
          alert(message);
          
          // Reset all states
          setShowEditModal(false);
          setSelectedUser(null);
          setLevelUpgradeWarning(null);
          setNewData({});
        })
        .catch((error) => {
          console.error("Error updating user: ", error);
          alert("Error updating user. Please try again.");
        });
    }
  };

  const handleDetail = (user: User) => {
    setSelectedUser(user);
    setShowDetailModal(true);
  };

  const getMembershipBadgeColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'platinum':
      case 'gold':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'silver':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case 'basic':
      case 'bronze':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'loffeefamily':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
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

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };
const handleTambahPoint = async () => {
  if (!selectedUser || !purchaseAmount || isNaN(parseInt(purchaseAmount))) {
    alert("Masukkan nominal pembelian yang valid.");
    return;
  }

  const nominal = parseInt(purchaseAmount);
  const membership = selectedUser.membership_status || 'Silver';

  const pointPer10k: { [key: string]: number } = {
    Silver: 1,
    Gold: 1.25,
    Platinum: 1.5,
    LoffeeFamily: 1,
  };

  // Pembulatan custom: <0.4 ke bawah, >=0.5 ke atas, 0.4–<0.5 tetap ke bawah
  const customRound = (num: number): number => {
    const integerPart = Math.floor(num);
    const decimalPart = num - integerPart;

    if (decimalPart < 0.4) return integerPart;
    if (decimalPart >= 0.5) return integerPart + 1;
    return integerPart; // 0.4 <= decimalPart < 0.5
  };

  // Hitung poin: purchaseAmount / 10000 -> ambil angka depannya -> kalikan pointPer10k -> pembulatan custom
  const baseCalculation = nominal / 10000;
  console.log('baseCalculation', baseCalculation);

  const flooredBase = Math.floor(baseCalculation);
  console.log('flooredBase', flooredBase);

  const multiplier = pointPer10k[membership] ?? 1;
  const rawEarnedPoints = flooredBase * multiplier;

  // Terapkan aturan pembulatan custom pada hasil akhir (kalau ada desimal)
  const earnedPoints = customRound(rawEarnedPoints);

  try {
    const userRef = ref(database, `userlogin/${selectedUser.uid}`);

    await update(userRef, {
      point_wallet: (selectedUser.point_wallet || 0) + earnedPoints,
      point_member: (selectedUser.point_member || 0) + earnedPoints
    });

    alert(`✅ Berhasil menambahkan ${earnedPoints} poin untuk ${selectedUser.namaLengkap}`);

    setShowPointModal(false);
    setPurchaseAmount('');
  } catch (error) {
    console.error("❌ Gagal menambahkan poin:", error);
    alert("Terjadi kesalahan saat menambahkan poin.");
  }
};






  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          User Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage your users and their membership status
        </p>
      </div>

      {/* Controls Section */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        {/* Export Button */}
        <button
          onClick={exportFilteredData}
          disabled={isExporting || users.length === 0}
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

        {/* Search Input */}
        <input
          type="text"
          placeholder="Search by name, phone, or email..."
          value={searchTerm}
          onChange={handleSearch}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />
      </div>

      {/* Stats Section */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <i className="fas fa-users text-blue-600 dark:text-blue-400"></i>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Users</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{users.length}</p>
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
              <p className="text-lg font-bold text-gray-900 dark:text-white">{filteredUsers.length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
              <i className="fas fa-star text-purple-600 dark:text-purple-400"></i>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Premium Members</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {users.filter(user => ['Gold', 'Platinum', 'LoffeeFamily'].includes(user.membership_status)).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            {/* Table Header */}
            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Membership
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Points
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    {searchTerm ? 'No users found matching your search criteria' : 'No users found'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.uid} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                          {/* {getInitials(user.namaLengkap)} */}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {user.namaLengkap}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            ID: {user.uid.slice(0, 8)}...
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm text-gray-900 dark:text-white">
                          {user.handphone}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {user.email}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge className={getMembershipBadgeColor(user.membership_status)}>
                        {user.membership_status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 dark:text-white">
                        <div>Member: {user.point_member?.toLocaleString() || 0}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          Wallet: {user.point_wallet?.toLocaleString() || 0}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">

                      {authUser?.admin_role == "Kasir" ?
                       <div className="flex gap-2">
                      <button
                          className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 transition-colors"
                          onClick={() => {
    setSelectedUser(user); // `user` sesuai dengan user yang sedang di-loop
    setShowPointModal(true);
  }}
                        >
                          Add Point
                        </button>

                      
                        <button
                          className="px-3 py-1 text-xs font-medium text-green-600 bg-green-50 rounded-md hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40 transition-colors"
                          onClick={() => handleDetail(user)}
                        >
                          Detail
                        </button>
                     

                      </div>
                      :
                       <div className="flex gap-2">
                      <button
                          className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 transition-colors"
                          onClick={() => {
    setSelectedUser(user); // `user` sesuai dengan user yang sedang di-loop
    setShowPointModal(true);
  }}
                        >
                          Add Point
                        </button>

                        <button
                          className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40 transition-colors"
                          onClick={() => handleEdit(user)}
                        >
                          Edit
                        </button>
                        <button
                          className="px-3 py-1 text-xs font-medium text-green-600 bg-green-50 rounded-md hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40 transition-colors"
                          onClick={() => handleDetail(user)}
                        >
                          Detail
                        </button>
                        <button
                          className="px-3 py-1 text-xs font-medium text-red-600 bg-red-50 rounded-md hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40 transition-colors"
                          onClick={() => handleDelete(user.uid)}
                        >
                          Delete
                        </button>

                      </div>
                       }
                     
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Level Upgrade Warning Modal */}
      {levelUpgradeWarning?.show && (
        <div className="fixed inset-0 flex items-center justify-center z-[60] bg-gray-900 bg-opacity-75 p-4">
          <div className="bg-white rounded-lg shadow-xl p-6 w-96 dark:bg-gray-800">
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                <i className="fas fa-arrow-up text-green-600 dark:text-green-400 text-xl"></i>
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Level Upgrade Available!
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  User qualifies for membership upgrade
                </p>
              </div>
            </div>
            
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Current Level:
                </span>
                <Badge className={getMembershipBadgeColor(levelUpgradeWarning.currentLevel)}>
                  {levelUpgradeWarning.currentLevel}
                </Badge>
              </div>
              
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  New Level:
                </span>
                <Badge className={getMembershipBadgeColor(levelUpgradeWarning.newLevel)}>
                  {levelUpgradeWarning.newLevel}
                </Badge>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Points:
                </span>
                <span className="text-sm text-gray-900 dark:text-white font-medium">
                  {levelUpgradeWarning.points.toLocaleString()}
                </span>
              </div>
            </div>
            
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
              Based on the new member points ({levelUpgradeWarning.points.toLocaleString()}), 
              this user qualifies for an upgrade from <strong>{levelUpgradeWarning.currentLevel}</strong> to{' '}
              <strong>{levelUpgradeWarning.newLevel}</strong>. Would you like to upgrade their membership level automatically?
            </p>
            
            <div className="flex gap-3">
              <button
                className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
                onClick={() => {
                  setLevelUpgradeWarning(null);
                  proceedWithUpdate(false);
                }}
              >
                Keep Current Level
              </button>
              <button
                className="flex-1 px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700"
                onClick={() => proceedWithUpdate(true)}
              >
                <i className="fas fa-arrow-up mr-2"></i>
                Upgrade Level
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedUser && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Edit User</h2>
            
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
                  onChange={(e) => {
                    // Remove any non-numeric characters and leading zeros for phone
                    const cleanPhone = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                    setNewData({ ...newData, handphone: cleanPhone });
                  }}
                  placeholder="Enter phone number"
                />
              </div>
              
              {/* Gender */}
<div>
  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
    Gender
  </label>
  <select
    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
    value={newData.gender || ''}
    onChange={(e) => setNewData({ ...newData, gender: e.target.value })}
  >
    <option value="">Pilih</option>
    <option value="Laki-laki">Laki-laki</option>
    <option value="Perempuan">Perempuan</option>
  </select>
</div>

{/* Birth Date */}
<div>
  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
    Birth Date
  </label>
  <input
    type="date"
    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
    value={newData.birth_date || ''}
    onChange={(e) => setNewData({ ...newData, birth_date: e.target.value })}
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
                  Address
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.address || ''}
                  onChange={(e) => setNewData({ ...newData, address: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Membership Status
                </label>
                <select
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={newData.membership_status || ''}
                  onChange={(e) => setNewData({ ...newData, membership_status: e.target.value })}
                >
                  <option value="Silver">Silver</option>
                  <option value="Gold">Gold</option>
                  <option value="Platinum">Platinum</option>
                  <option value="LoffeeFamily">Loffee Family</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Member Points
                  <span className="text-xs text-blue-600 dark:text-blue-400 ml-2">
                    (Level upgrade will be checked automatically)
                  </span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={formatNumberDisplay(newData.point_member)}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, ''); // Only numbers
                    handleNumberInput(value, (val) => setNewData({ ...newData, point_member: val }));
                  }}
                  placeholder="Enter member points"
                  onBlur={(e) => {
                    // Ensure we have a valid number on blur
                    const value = e.target.value;
                    if (!value || value === '') {
                      setNewData({ ...newData, point_member: 0 });
                    }
                  }}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Wallet Points
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  value={formatNumberDisplay(newData.point_wallet)}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, ''); // Only numbers
                    handleNumberInput(value, (val) => setNewData({ ...newData, point_wallet: val }));
                  }}
                  placeholder="Enter wallet points"
                  onBlur={(e) => {
                    // Ensure we have a valid number on blur
                    const value = e.target.value;
                    if (!value || value === '') {
                      setNewData({ ...newData, point_wallet: 0 });
                    }
                  }}
                />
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
      {showDetailModal && selectedUser && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">User Details</h2>
            
            <div className="space-y-3">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {getInitials(selectedUser.namaLengkap)}
                </div>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">UID:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.uid}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Full Name:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.namaLengkap}</span>
              </div>
              
              <div>
  <span className="font-medium text-gray-700 dark:text-gray-300">Gender:</span>
  <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.gender || '-'}</span>
</div>

<div>
  <span className="font-medium text-gray-700 dark:text-gray-300">Birth Date:</span>
  <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.birth_date || '-'}</span>
</div>

              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Phone:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.handphone}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Email:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.email}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Address:</span>
                <span className="ml-2 text-gray-900 dark:text-white">{selectedUser.address}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Membership:</span>
                <span className="ml-2">
                  <Badge className={getMembershipBadgeColor(selectedUser.membership_status)}>
                    {selectedUser.membership_status}
                  </Badge>
                </span>
              </div>

              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Member Points:</span>
                <span className="ml-2 text-gray-900 dark:text-white">
                  {selectedUser.point_member?.toLocaleString() || 0}
                </span>
              </div>

              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">Wallet Points:</span>
                <span className="ml-2 text-gray-900 dark:text-white">
                  {selectedUser.point_wallet?.toLocaleString() || 0}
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
      
      
      {showPointModal && selectedUser && (
  <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50 p-4">
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-full max-w-md">
      <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
        Tambah Point - {selectedUser.namaLengkap}
      </h2>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Nominal Pembelian (Rp)
          </label>
          <input
            type="number"
            value={purchaseAmount}
      onChange={(e) => setPurchaseAmount(e.target.value)}

            className="mt-1 block w-full px-3 py-2 border rounded-md dark:bg-gray-700 dark:text-white"
            placeholder="contoh: 100000"
          />
        </div>
        
        <button
          onClick={handleTambahPoint}
          className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded"
        >
          Simpan Point
        </button>

        <button
          onClick={() => {
            setShowPointModal(false);
            setPurchaseAmount('');
          }}
          className="w-full bg-gray-300 hover:bg-gray-400 text-gray-800 font-semibold py-2 px-4 rounded"
        >
          Batal
        </button>
      </div>
    </div>
  </div>
)}

    </div>
  );
}