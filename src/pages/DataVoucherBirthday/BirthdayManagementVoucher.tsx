import React, { useEffect, useState } from "react";
import axios from "axios";

// Enhanced Error Interface
interface ApiError {
  response?: {
    status: number;
    data?: { message?: string };
  };
  request?: any;
  message?: string;
}

// Types
interface BirthdayTemplate {
  title: string;
  description: string;
  voucher_type: string;
  nominal: number;
  point_price: number;
  min_transaction: number;
  category: string;
  image_url: string;
  validity_days: number;
  membership_type: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface WelcomeTemplate {
  id?: string;
  title: string;
  description: string;
  voucher_type: string;
  nominal: number;
  point_price: number;
  min_transaction: number;
  category: string;
  image_url: string;
  validity_days: number;
  membership_type: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface BirthdayTemplates {
  [gender: string]: {
    [membershipType: string]: BirthdayTemplate;
  };
}

interface BirthdayLog {
  uid: string;
  user_name: string;
  phone: string;
  email: string;
  gender: string;
  membership_status: string;
  birth_date: string;
  voucher_data: {
    voucher_id: string;
    voucher_code: string;
    created_at: string;
    expired_date: string;
    template_used: BirthdayTemplate;
  };
}

interface WelcomeLog {
  uid: string;
  user_name: string;
  phone: string;
  email: string;
  membership_status: string;
  registration_date: string;
  voucher_data: {
    voucher_id: string;
    voucher_code: string;
    created_at: string;
    expired_date: string;
    template_used: WelcomeTemplate;
  };
}

// Constants - Fixed magic numbers
const API_BASE_URL = "https://api.loffee.id/api";
// const API_BASE_URL = "http://localhost:8188/api";

const PAGINATION_LIMIT = 20;
const DEFAULT_BIRTHDAY_VALIDITY_DAYS = 7;
const DEFAULT_WELCOME_VALIDITY_DAYS = 30;

const VOUCHER_TYPES = ["discount", "cashback", "free_item"];
const GENDERS = ["Laki-laki", "Perempuan"];
const MEMBERSHIP_TYPES = ["Silver", "Gold", "Platinum", "TemanLoffee"];

const INITIAL_BIRTHDAY_TEMPLATE: BirthdayTemplate = {
  title: "",
  description: "Selamat ulang tahun! Nikmati voucher spesial dari kami 🎁",
  voucher_type: "discount",
  nominal: 0,
  point_price: 0,
  min_transaction: 0,
  category: "Ulang Tahun",
  image_url: "https://example.com/default-birthday.jpg",
  validity_days: DEFAULT_BIRTHDAY_VALIDITY_DAYS,
  membership_type: "Silver",
  is_active: true,
  created_by: "admin",
  created_at: "",
  updated_at: ""
};

const INITIAL_WELCOME_TEMPLATE: WelcomeTemplate = {
  title: "",
  description: "Selamat bergabung! Nikmati voucher welcome dari kami 🎉",
  voucher_type: "discount",
  nominal: 0,
  point_price: 0,
  min_transaction: 0,
  category: "Welcome",
  image_url: "https://example.com/default-welcome.jpg",
  validity_days: DEFAULT_WELCOME_VALIDITY_DAYS,
  membership_type: "Silver",
  is_active: true,
  created_by: "admin",
  created_at: "",
  updated_at: ""
};

export default function BirthdayVoucherManagement() {
  // State Management
  const [birthdayTemplates, setBirthdayTemplates] = useState<BirthdayTemplates>({});
  const [welcomeTemplates, setWelcomeTemplates] = useState<WelcomeTemplate[]>([]);
  const [birthdayLogs, setBirthdayLogs] = useState<BirthdayLog[]>([]);
  const [welcomeLogs, setWelcomeLogs] = useState<WelcomeLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string>(''); // Added for individual loading states
  const [activeTab, setActiveTab] = useState<'birthday-templates' | 'welcome-templates' | 'birthday-logs' | 'welcome-logs'>('birthday-templates');
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'birthday' | 'welcome'>('birthday');
  const [selectedGender, setSelectedGender] = useState<string>('');
  const [selectedMembership, setSelectedMembership] = useState<string>('');
  const [birthdayFormData, setBirthdayFormData] = useState<BirthdayTemplate>(INITIAL_BIRTHDAY_TEMPLATE);
  const [welcomeFormData, setWelcomeFormData] = useState<WelcomeTemplate>(INITIAL_WELCOME_TEMPLATE);
  const [editingWelcomeId, setEditingWelcomeId] = useState<string>('');
  
  // Filter State untuk logs
  const [logYear, setLogYear] = useState(new Date().getFullYear());
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Validation Functions - Added
  const validateImageUrl = (url: string): boolean => {
    if (!url) return true; // Optional field
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const validateForm = (formData: BirthdayTemplate | WelcomeTemplate): string[] => {
    const errors: string[] = [];
    
    if (!formData.title.trim()) errors.push("Judul voucher wajib diisi");
    if (!formData.description.trim()) errors.push("Deskripsi wajib diisi");
    if (formData.nominal <= 0) errors.push("Nominal harus lebih dari 0");
    if (formData.validity_days <= 0) errors.push("Validity days harus lebih dari 0");
    if (formData.image_url && !validateImageUrl(formData.image_url)) {
      errors.push("Format URL gambar tidak valid");
    }
    
    return errors;
  };

  // Enhanced Error Handling Function
  const handleError = (error: ApiError | Error, defaultMessage: string): string => {
    console.error(defaultMessage, error);
    
    if ('response' in error && error.response) {
      // Server responded with error status
      return error.response.data?.message || `Server error: ${error.response.status}`;
    } else if ('request' in error && error.request) {
      // Network error
      return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.";
    } else {
      // Other error
      return error.message || "Terjadi kesalahan yang tidak diketahui";
    }
  };

  // Helper Functions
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
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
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

  const getBadgeStyle = (type: string, value: string | boolean) => {
    const styles = {
      voucher_type: {
        discount: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
        cashback: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
        free_item: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300',
      },
      gender: {
        'Laki-laki': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
        'Perempuan': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300',
      },
      membership: {
        'Silver': 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300',
        'Gold': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
        'Platinum': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
        'TemanLoffee': 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
      },
      status: {
        true: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
        false: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
      }
    };

    const key = String(value);
    const styleGroup = styles[type as keyof typeof styles] as Record<string, string> | undefined;
    return styleGroup?.[key] || 'bg-gray-100 text-gray-800';
  };

  // Effects - Fixed search pagination reset
  useEffect(() => {
    loadData();
  }, [activeTab, logYear, currentPage]);

  // Reset page when search term changes
  useEffect(() => {
    if (searchTerm) {
      setCurrentPage(1);
    }
  }, [searchTerm]);

  // API Functions with Enhanced Error Handling
  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'birthday-templates') {
        await loadBirthdayTemplates();
      } else if (activeTab === 'welcome-templates') {
        await loadWelcomeTemplates();
      } else if (activeTab === 'birthday-logs') {
        await loadBirthdayLogs();
      } else if (activeTab === 'welcome-logs') {
        await loadWelcomeLogs();
      }
    } catch (error) {
      const errorMessage = handleError(error as ApiError, "Error loading data:");
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const loadBirthdayTemplates = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/birthday-template`);
      if (response.data.success) {
        setBirthdayTemplates(response.data.data || {});
      } else {
        console.error("Failed to load birthday templates:", response.data.message);
        setBirthdayTemplates({});
      }
    } catch (error) {
      console.error("Error loading birthday templates:", error);
      setBirthdayTemplates({});
      throw error;
    }
  };

  const loadWelcomeTemplates = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/welcome-template`);
      if (response.data) {
       const rawData = response.data.data;
const templates: WelcomeTemplate[] = rawData
  ? Object.values(rawData) as WelcomeTemplate[]
  : [];
setWelcomeTemplates(templates);

      } else {
        console.error("Failed to load welcome templates:", response.data.message);
        setWelcomeTemplates([]);
      }
    } catch (error) {
      console.error("Error loading welcome templates:", error);
      setWelcomeTemplates([]);
      throw error;
    }
  };

  const loadBirthdayLogs = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/birthday-voucher-logs`, {
        params: {
          year: logYear,
          page: currentPage,
          limit: PAGINATION_LIMIT
        }
      });
      if (response.data.success) {
        setBirthdayLogs(response.data.data || []);
        setTotalPages(response.data.pagination?.total_pages || 1);
        setTotalItems(response.data.pagination?.total_items || 0);
      } else {
        console.error("Failed to load birthday logs:", response.data.message);
        setBirthdayLogs([]);
      }
    } catch (error) {
      console.error("Error loading birthday logs:", error);
      setBirthdayLogs([]);
      throw error;
    }
  };

  const loadWelcomeLogs = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/welcome-voucher-logs`, {
        params: {
          year: logYear,
          page: currentPage,
          limit: PAGINATION_LIMIT
        }
      });
      if (response.data.success) {
        setWelcomeLogs(response.data.data || []);
        setTotalPages(response.data.pagination?.total_pages || 1);
        setTotalItems(response.data.pagination?.total_items || 0);
      } else {
        console.error("Failed to load welcome logs:", response.data.message);
        setWelcomeLogs([]);
      }
    } catch (error) {
      console.error("Error loading welcome logs:", error);
      setWelcomeLogs([]);
      throw error;
    }
  };

  // CRUD Operations with Enhanced Error Handling and Validation
  const handleBirthdaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    const validationErrors = validateForm(birthdayFormData);
    if (validationErrors.length > 0) {
      alert("Validasi gagal:\n" + validationErrors.join("\n"));
      return;
    }

    if (!selectedGender || !selectedMembership) {
      alert("Mohon pilih gender dan membership type untuk template");
      return;
    }

    setLoading(true);
    try {
      const dataToSend = {
        ...birthdayFormData,
        gender: selectedGender,
        membership_type: selectedMembership,
        nominal: parseInt(String(birthdayFormData.nominal)) || 0,
        point_price: parseInt(String(birthdayFormData.point_price)) || 0,
        min_transaction: parseInt(String(birthdayFormData.min_transaction)) || 0,
        validity_days: parseInt(String(birthdayFormData.validity_days)) || DEFAULT_BIRTHDAY_VALIDITY_DAYS,
        updated_at: new Date().toISOString(),
      };

      const templateExists = birthdayTemplates[selectedGender]?.[selectedMembership];
      
      if (templateExists) {
        const response = await axios.put(
          `${API_BASE_URL}/birthday-template/${selectedGender}/${selectedMembership}`, 
          dataToSend
        );
        
        if (response.data.success) {
          alert(`Template birthday ${selectedGender} ${selectedMembership} berhasil diupdate!`);
          await loadBirthdayTemplates();
          closeModal();
        } else {
          throw new Error(response.data.message || 'Gagal mengupdate template');
        }
      } else {
        const response = await axios.post(`${API_BASE_URL}/birthday-template`, {
          ...dataToSend,
          created_at: new Date().toISOString(),
        });
        
        if (response.data.success) {
          alert(`Template birthday ${selectedGender} ${selectedMembership} berhasil dibuat!`);
          await loadBirthdayTemplates();
          closeModal();
        } else {
          throw new Error(response.data.message || 'Gagal membuat template');
        }
      }
    } catch (error) {
      const errorMessage = handleError(error as ApiError, "Error saving birthday template:");
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

const handleWelcomeSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  
  // Validation
  const validationErrors = validateForm(welcomeFormData);
  if (validationErrors.length > 0) {
    alert("Validasi gagal:\n" + validationErrors.join("\n"));
    return;
  }

  if (!selectedMembership) {
    alert("Mohon pilih membership type untuk template");
    return;
  }

  setLoading(true);
  try {
    const dataToSend = {
      ...welcomeFormData,
      membership_type: selectedMembership,
      nominal: parseInt(String(welcomeFormData.nominal)) || 0,
      point_price: parseInt(String(welcomeFormData.point_price)) || 0,
      min_transaction: parseInt(String(welcomeFormData.min_transaction)) || 0,
      validity_days: parseInt(String(welcomeFormData.validity_days)) || DEFAULT_WELCOME_VALIDITY_DAYS,
      updated_at: new Date().toISOString(),
    };

    if (editingWelcomeId) {
      // Ubah endpoint untuk menggunakan membership_type sebagai parameter
      const response = await axios.put(`${API_BASE_URL}/welcome-template/${selectedMembership}`, dataToSend);
      
      if (response.data.success) {
        alert(`Template welcome ${selectedMembership} berhasil diupdate!`);
        await loadWelcomeTemplates();
        closeModal();
      } else {
        throw new Error(response.data.message || 'Gagal mengupdate template');
      }
    } else {
      const response = await axios.post(`${API_BASE_URL}/welcome-template`, {
        ...dataToSend,
        created_at: new Date().toISOString(),
      });
      
      if (response.data.success) {
        alert(`Template welcome ${selectedMembership} berhasil dibuat!`);
        await loadWelcomeTemplates();
        closeModal();
      } else {
        throw new Error(response.data.message || 'Gagal membuat template');
      }
    }
  } catch (error) {
    const errorMessage = handleError(error as ApiError, "Error saving welcome template:");
    alert(errorMessage);
  } finally {
    setLoading(false);
  }
};

  // Fixed Individual Loading States
  const toggleBirthdayTemplateStatus = async (gender: string, membership: string, currentStatus: boolean) => {
    const loadingKey = `birthday-${gender}-${membership}`;
    setActionLoading(loadingKey);
    try {
      const response = await axios.put(`${API_BASE_URL}/birthday-template/${gender}/${membership}`, {
        is_active: !currentStatus,
        updated_at: new Date().toISOString()
      });
      
      if (response.data.success) {
        alert(`Template birthday ${gender} ${membership} berhasil ${currentStatus ? 'dinonaktifkan' : 'diaktifkan'}!`);
        await loadBirthdayTemplates();
      } else {
        throw new Error(response.data.message || 'Gagal mengubah status template');
      }
    } catch (error) {
      const errorMessage = handleError(error as ApiError, "Error toggling birthday template status:");
      alert(errorMessage);
    } finally {
      setActionLoading('');
    }
  };

  // Fixed Welcome Template Operations with proper ID handling
  const toggleWelcomeTemplateStatus = async (template: WelcomeTemplate, currentStatus: boolean) => {
    const templateId = template.id || template.membership_type;
    const loadingKey = `welcome-toggle-${templateId}`;
    setActionLoading(loadingKey);
    try {
      const response = await axios.put(`${API_BASE_URL}/welcome-template/${templateId}`, {
        is_active: !currentStatus,
        updated_at: new Date().toISOString()
      });
      
      if (response.data.success) {
        alert(`Template welcome berhasil ${currentStatus ? 'dinonaktifkan' : 'diaktifkan'}!`);
        await loadWelcomeTemplates();
      } else {
        throw new Error(response.data.message || 'Gagal mengubah status template');
      }
    } catch (error) {
      const errorMessage = handleError(error as ApiError, "Error toggling welcome template status:");
      alert(errorMessage);
    } finally {
      setActionLoading('');
    }
  };

  const deleteWelcomeTemplate = async (template: WelcomeTemplate) => {
    if (!confirm('Yakin ingin menghapus template welcome ini?')) return;
    
    const templateId = template.id || template.membership_type;
    const loadingKey = `welcome-delete-${templateId}`;
    setActionLoading(loadingKey);
    try {
      const response = await axios.delete(`${API_BASE_URL}/welcome-template/${templateId}`);
      
      if (response.data.success) {
        alert('Template welcome berhasil dihapus!');
        await loadWelcomeTemplates();
      } else {
        throw new Error(response.data.message || 'Gagal menghapus template');
      }
    } catch (error) {
      const errorMessage = handleError(error as ApiError, "Error deleting welcome template:");
      alert(errorMessage);
    } finally {
      setActionLoading('');
    }
  };

  // Fixed Modal Functions with proper form reset
  const openBirthdayModal = (gender: string, membership: string) => {
    const existingTemplate = birthdayTemplates[gender]?.[membership];
    setModalType('birthday');
    setSelectedGender(gender);
    setSelectedMembership(membership);
    setBirthdayFormData(existingTemplate ? { ...existingTemplate } : { ...INITIAL_BIRTHDAY_TEMPLATE, membership_type: membership });
    setShowModal(true);
  };

  const openWelcomeModal = (membership: string, template?: WelcomeTemplate) => {
    setModalType('welcome');
    setSelectedMembership(membership);
    setEditingWelcomeId(template ? (template.id || membership) : '');
    setWelcomeFormData(template ? { ...template } : { ...INITIAL_WELCOME_TEMPLATE, membership_type: membership });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setModalType('birthday');
    setSelectedGender('');
    setSelectedMembership('');
    setEditingWelcomeId('');
    setBirthdayFormData({ ...INITIAL_BIRTHDAY_TEMPLATE });
    setWelcomeFormData({ ...INITIAL_WELCOME_TEMPLATE });
  };

  // Component Renders
  const Badge = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  );

  const StatCard = ({ title, value, icon, color }: {
    title: string;
    value: number | string;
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

  // Calculate stats
  const birthdayTemplateStats = {
    total: Object.values(birthdayTemplates).reduce((acc, genderTemplates) => 
      acc + Object.keys(genderTemplates || {}).length, 0
    ),
    active: Object.values(birthdayTemplates).reduce((acc, genderTemplates) => 
      acc + Object.values(genderTemplates || {}).filter(t => t?.is_active).length, 0
    ),
    inactive: Object.values(birthdayTemplates).reduce((acc, genderTemplates) => 
      acc + Object.values(genderTemplates || {}).filter(t => t && !t.is_active).length, 0
    ),
  };

  const welcomeTemplateStats = {
    total: welcomeTemplates.length,
    active: welcomeTemplates.filter(t => t.is_active).length,
    inactive: welcomeTemplates.filter(t => !t.is_active).length,
  };

  // Filter logs based on search
  const filteredBirthdayLogs = birthdayLogs.filter(log => 
    !searchTerm || 
    log.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.phone?.includes(searchTerm) ||
    log.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.voucher_data?.voucher_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredWelcomeLogs = welcomeLogs.filter(log => 
    !searchTerm || 
    log.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.phone?.includes(searchTerm) ||
    log.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.voucher_data?.voucher_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Voucher Management System
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Kelola template voucher birthday dan welcome untuk berbagai membership type
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="-mb-px flex space-x-8 overflow-x-auto">
            <button
              onClick={() => setActiveTab('birthday-templates')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'birthday-templates'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-birthday-cake mr-2"></i>
              Birthday Templates ({birthdayTemplateStats.total})
            </button>
            <button
              onClick={() => setActiveTab('welcome-templates')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'welcome-templates'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-user-plus mr-2"></i>
              Welcome Templates ({welcomeTemplateStats.total})
            </button>
            <button
              onClick={() => setActiveTab('birthday-logs')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'birthday-logs'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-history mr-2"></i>
              Birthday Logs ({activeTab === 'birthday-logs' ? totalItems : 0})
            </button>
            <button
              onClick={() => setActiveTab('welcome-logs')}
              className={`py-2 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'welcome-logs'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
              }`}
            >
              <i className="fas fa-clipboard-list mr-2"></i>
              Welcome Logs ({activeTab === 'welcome-logs' ? totalItems : 0})
            </button>
          </nav>
        </div>
      </div>

      {/* Stats Cards */}
      {activeTab === 'birthday-templates' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard title="Total Birthday Templates" value={birthdayTemplateStats.total} icon="birthday-cake" color="bg-blue-100" />
          <StatCard title="Template Aktif" value={birthdayTemplateStats.active} icon="check-circle" color="bg-green-100" />
          <StatCard title="Template Nonaktif" value={birthdayTemplateStats.inactive} icon="pause-circle" color="bg-red-100" />
          <StatCard title="Total Welcome Templates" value={welcomeTemplateStats.total} icon="user-plus" color="bg-orange-100" />
        </div>
      )}

      {activeTab === 'welcome-templates' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard title="Total Welcome Templates" value={welcomeTemplateStats.total} icon="user-plus" color="bg-orange-100" />
          <StatCard title="Template Aktif" value={welcomeTemplateStats.active} icon="check-circle" color="bg-green-100" />
          <StatCard title="Template Nonaktif" value={welcomeTemplateStats.inactive} icon="pause-circle" color="bg-red-100" />
          <StatCard title="Total Birthday Templates" value={birthdayTemplateStats.total} icon="birthday-cake" color="bg-blue-100" />
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-col lg:flex-row gap-4 mb-6">
        <div className="flex gap-3">
          <button
            onClick={loadData}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center gap-2"
            disabled={loading}
          >
            <i className={`fas fa-sync-alt ${loading ? 'animate-spin' : ''}`}></i>
            Refresh
          </button>

          {activeTab === 'welcome-templates' && (
            <button
              onClick={() => openWelcomeModal('Silver')}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2"
              disabled={loading}
            >
              <i className="fas fa-plus mr-2"></i>
              Buat Template Welcome
            </button>
          )}
        </div>

        {(activeTab === 'birthday-logs' || activeTab === 'welcome-logs') && (
          <div className="flex gap-3">
            <select
              value={logYear}
              onChange={(e) => {
                setLogYear(parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            
            <input
              type="text"
              placeholder="Cari user, phone, email, kode voucher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            />
          </div>
        )}
      </div>

      {/* Content based on active tab */}
      {activeTab === 'birthday-templates' && (
        /* Birthday Templates Tab */
        <div className="space-y-8">
          {GENDERS.map(gender => (
            <div key={gender} className="space-y-4">
              <div className="flex items-center gap-3 mb-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-medium ${
                  gender === 'Laki-laki' ? 'bg-blue-600' : 'bg-pink-600'
                }`}>
                  <i className={`fas fa-${gender === 'Laki-laki' ? 'mars' : 'venus'} text-sm`}></i>
                </div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Birthday Template {gender}
                </h2>
                <Badge className={getBadgeStyle('gender', gender)}>
                  {gender}
                </Badge>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {MEMBERSHIP_TYPES.map(membership => {
                  const template = birthdayTemplates[gender]?.[membership];
                  const loadingKey = `birthday-${gender}-${membership}`;
                  
                  return (
                    <div key={`${gender}-${membership}`} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Badge className={getBadgeStyle('membership', membership)}>
                            {membership}
                          </Badge>
                        </div>
                        
                        {template && (
                          <Badge className={getBadgeStyle('status', template.is_active)}>
                            {template.is_active ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        )}
                      </div>

                      {template ? (
                        <div className="space-y-3">
                          <div>
                            <h4 className="font-medium text-gray-900 dark:text-white text-sm">{template.title}</h4>
                            <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">{template.description}</p>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-gray-500">Nominal:</span>
                              <div className="font-medium text-green-600">{formatCurrency(template.nominal)}</div>
                            </div>
                            <div>
                              <span className="text-gray-500">Point Price:</span>
                              <div className="font-medium">{template.point_price} pts</div>
                            </div>
                            <div>
                              <span className="text-gray-500">Min. Trans:</span>
                              <div className="font-medium">{formatCurrency(template.min_transaction)}</div>
                            </div>
                            <div>
                              <span className="text-gray-500">Validity:</span>
                              <div className="font-medium">{template.validity_days}d</div>
                            </div>
                          </div>
                          
                          <div className="flex flex-wrap gap-1">
                            <Badge className={getBadgeStyle('voucher_type', template.voucher_type)}>
                              {template.voucher_type.replace('_', ' ')}
                            </Badge>
                          </div>
                          
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            <div>Dibuat: {formatDate(template.created_at)}</div>
                          </div>
                          
                          <div className="flex gap-1 pt-2 border-t border-gray-200 dark:border-gray-600">
                            <button
                              onClick={() => openBirthdayModal(gender, membership)}
                              className="flex-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
                              disabled={loading || actionLoading === loadingKey}
                            >
                              <i className="fas fa-edit mr-1"></i>
                              Edit
                            </button>
                            
                            <button
                              onClick={() => toggleBirthdayTemplateStatus(gender, membership, template.is_active)}
                              className={`px-2 py-1 text-xs font-medium rounded ${
                                template.is_active 
                                  ? 'text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400'
                                  : 'text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400'
                              }`}
                              disabled={loading || actionLoading === loadingKey}
                            >
                              <i className={`fas fa-${actionLoading === loadingKey ? 'spinner fa-spin' : template.is_active ? 'pause' : 'play'} mr-1`}></i>
                              {template.is_active ? 'Off' : 'On'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-6">
                          <div className="text-gray-400 mb-3">
                            <i className="fas fa-birthday-cake text-2xl"></i>
                          </div>
                          <p className="text-gray-500 dark:text-gray-400 mb-3 text-sm">
                            Belum ada template untuk {membership}
                          </p>
                          <button
                            onClick={() => openBirthdayModal(gender, membership)}
                            className="px-3 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 font-medium"
                            disabled={loading}
                          >
                            <i className="fas fa-plus mr-1"></i>
                            Buat Template
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'welcome-templates' && (
        /* Welcome Templates Tab */
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            
            {MEMBERSHIP_TYPES.filter(m => ['Silver', 'TemanLoffee'].includes(m)).map((membershipType) => {
              console.log("membershipType:", membershipType);
console.log("available types:", welcomeTemplates);

              const template = welcomeTemplates.find(t => t.membership_type === membershipType);
              const templateId = template?.id || membershipType;
              const toggleLoadingKey = `welcome-toggle-${templateId}`;
              const deleteLoadingKey = `welcome-delete-${templateId}`;
              
              return (
                <div key={membershipType} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <Badge className={getBadgeStyle('membership', membershipType)}>
                      {membershipType}
                    </Badge>
                    {template && (
                      <Badge className={getBadgeStyle('status', template.is_active)}>
                        {template.is_active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    )}
                  </div>

                  {template ? (
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white text-sm">{template.title}</h4>
                        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">{template.description}</p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-gray-500">Nominal:</span>
                          <div className="font-medium text-green-600">{formatCurrency(template.nominal)}</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Point Price:</span>
                          <div className="font-medium">{template.point_price} pts</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Min. Trans:</span>
                          <div className="font-medium">{formatCurrency(template.min_transaction)}</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Validity:</span>
                          <div className="font-medium">{template.validity_days}d</div>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap gap-1">
                        <Badge className={getBadgeStyle('voucher_type', template.voucher_type)}>
                          {template.voucher_type.replace('_', ' ')}
                        </Badge>
                      </div>
                      
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        <div>Dibuat: {formatDate(template.created_at)}</div>
                      </div>
                      
                      <div className="flex gap-1 pt-2 border-t border-gray-200 dark:border-gray-600">
                        <button
                          onClick={() => openWelcomeModal(membershipType, template)}
                          className="flex-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
                          disabled={loading || actionLoading === toggleLoadingKey || actionLoading === deleteLoadingKey}
                        >
                          <i className="fas fa-edit mr-1"></i>
                          Edit
                        </button>
                        
                        <button
                          onClick={() => toggleWelcomeTemplateStatus(template, template.is_active)}
                          className={`px-2 py-1 text-xs font-medium rounded ${
                            template.is_active 
                              ? 'text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400'
                              : 'text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400'
                          }`}
                          disabled={loading || actionLoading === toggleLoadingKey || actionLoading === deleteLoadingKey}
                        >
                          <i className={`fas fa-${actionLoading === toggleLoadingKey ? 'spinner fa-spin' : template.is_active ? 'pause' : 'play'} mr-1`}></i>
                          {template.is_active ? 'Off' : 'On'}
                        </button>

                        <button
                          onClick={() => deleteWelcomeTemplate(template)}
                          className="px-2 py-1 text-xs font-medium text-red-600 bg-red-50 rounded hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400"
                          disabled={loading || actionLoading === toggleLoadingKey || actionLoading === deleteLoadingKey}
                        >
                          <i className={`fas fa-${actionLoading === deleteLoadingKey ? 'spinner fa-spin' : 'trash'} mr-1`}></i>
                          Del
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <div className="text-gray-400 mb-3">
                        <i className="fas fa-user-plus text-2xl"></i>
                      </div>
                      <p className="text-gray-500 dark:text-gray-400 mb-3 text-sm">
                        Belum ada template untuk {membershipType}
                      </p>
                      <button
                        onClick={() => openWelcomeModal(membershipType)}
                        className="px-3 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 font-medium"
                        disabled={loading}
                      >
                        <i className="fas fa-plus mr-1"></i>
                        Buat Template
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(activeTab === 'birthday-logs' || activeTab === 'welcome-logs') && (
        /* Logs Tab - Enhanced with Mobile Responsiveness */
        <div className="space-y-6">
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <div className="inline-block min-w-full align-middle">
                <table className="min-w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        User Info
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Voucher Details
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Kode Voucher
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Tanggal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                    {loading && (activeTab === 'birthday-logs' ? filteredBirthdayLogs : filteredWelcomeLogs).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                          <div className="flex items-center justify-center">
                            <i className="fas fa-spinner fa-spin mr-2"></i>
                            Loading data...
                          </div>
                        </td>
                      </tr>
                    ) : (activeTab === 'birthday-logs' ? filteredBirthdayLogs : filteredWelcomeLogs).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                          {(activeTab === 'birthday-logs' ? birthdayLogs : welcomeLogs).length === 0 
                            ? `Tidak ada riwayat voucher ${activeTab === 'birthday-logs' ? 'birthday' : 'welcome'}` 
                            : 'Tidak ada data yang sesuai pencarian'}
                        </td>
                      </tr>
                    ) : (
                      (activeTab === 'birthday-logs' ? filteredBirthdayLogs : filteredWelcomeLogs).map((log: any, index) => (
                        <tr key={`${log.uid}-${index}`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                                {getInitials(log.user_name)}
                              </div>
                              <div>
                                <div className="text-sm font-medium text-gray-900 dark:text-white">
                                  {log.user_name}
                                </div>
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                  {log.phone} • {log.email}
                                </div>
                                <div className="flex gap-2 mt-1">
                                  {activeTab === 'birthday-logs' && log.gender && (
                                    <Badge className={getBadgeStyle('gender', log.gender)}>
                                      {log.gender}
                                    </Badge>
                                  )}
                                  <Badge className={getBadgeStyle('membership', log.membership_status)}>
                                    {log.membership_status}
                                  </Badge>
                                </div>
                                <div className="text-xs text-gray-400">
                                  {activeTab === 'birthday-logs' 
                                    ? `Lahir: ${formatDate(log.birth_date)}` 
                                    : `Daftar: ${formatDate(log.registration_date)}`}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
                              {log.voucher_data?.template_used?.title || 'N/A'}
                            </div>
                            <div className="text-sm text-green-600 font-semibold">
                              {formatCurrency(log.voucher_data?.template_used?.nominal || 0)}
                            </div>
                            <div className="flex gap-2 mt-1">
                              {log.voucher_data?.template_used?.voucher_type && (
                                <Badge className={getBadgeStyle('voucher_type', log.voucher_data.template_used.voucher_type)}>
                                  {log.voucher_data.template_used.voucher_type.replace('_', ' ')}
                                </Badge>
                              )}
                              {log.voucher_data?.template_used?.membership_type && (
                                <Badge className={getBadgeStyle('membership', log.voucher_data.template_used.membership_type)}>
                                  {log.voucher_data.template_used.membership_type}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-mono font-medium text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                              {log.voucher_data?.voucher_code || 'N/A'}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              <div>Dibuat: {formatDate(log.voucher_data?.created_at || '')}</div>
                              <div>Exp: {formatDate(log.voucher_data?.expired_date || '')}</div>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Pagination for logs */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white dark:bg-gray-800 px-6 py-3 border border-gray-200 dark:border-gray-700 rounded-lg">
              <div className="text-sm text-gray-700 dark:text-gray-300">
                Menampilkan <span className="font-medium">{(currentPage - 1) * PAGINATION_LIMIT + 1}</span> hingga{' '}
                <span className="font-medium">{Math.min(currentPage * PAGINATION_LIMIT, totalItems)}</span> dari{' '}
                <span className="font-medium">{totalItems}</span> hasil
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1 || loading}
                  className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300"
                >
                  <i className="fas fa-chevron-left mr-1"></i>
                  Previous
                </button>
                
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i;
                    if (pageNum > totalPages) return null;
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        disabled={loading}
                        className={`px-3 py-2 text-sm font-medium rounded-md ${
                          pageNum === currentPage
                            ? 'text-blue-600 bg-blue-50 border border-blue-300 dark:bg-blue-900/20 dark:text-blue-400'
                            : 'text-gray-500 bg-white border border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages || loading}
                  className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300"
                >
                  Next
                  <i className="fas fa-chevron-right ml-1"></i>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fixed Modal for Add/Edit Template */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4 pt-30">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto dark:bg-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {modalType === 'birthday' 
                  ? `${birthdayTemplates[selectedGender]?.[selectedMembership] ? 'Edit' : 'Buat'} Template Birthday`
                  : `${editingWelcomeId ? 'Edit' : 'Buat'} Template Welcome`}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                disabled={loading}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="mb-4 flex gap-2">
              {modalType === 'birthday' && (
                <Badge className={getBadgeStyle('gender', selectedGender)}>
                  {selectedGender}
                </Badge>
              )}
              <Badge className={getBadgeStyle('membership', selectedMembership)}>
                {selectedMembership}
              </Badge>
              <Badge className={`${modalType === 'birthday' ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'}`}>
                {modalType === 'birthday' ? 'Birthday' : 'Welcome'}
              </Badge>
            </div>
            
            <form onSubmit={modalType === 'birthday' ? handleBirthdaySubmit : handleWelcomeSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* FIXED: Single Title Field */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Judul Voucher <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.title : welcomeFormData.title}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, title: e.target.value })
                      : setWelcomeFormData({ ...welcomeFormData, title: e.target.value })
                    }
                    placeholder={`Voucher ${modalType === 'birthday' ? 'Ulang Tahun' : 'Welcome'} ${selectedMembership}`}
                    required
                    disabled={loading}
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Deskripsi <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    rows={3}
                    value={modalType === 'birthday' ? birthdayFormData.description : welcomeFormData.description}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, description: e.target.value })
                      : setWelcomeFormData({ ...welcomeFormData, description: e.target.value })
                    }
                    placeholder={modalType === 'birthday' 
                      ? "Selamat ulang tahun! Nikmati voucher spesial dari kami 🎁"
                      : "Selamat bergabung! Nikmati voucher welcome dari kami 🎉"
                    }
                    required
                    disabled={loading}
                  />
                </div>

                {modalType === 'welcome' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Membership Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                      value={selectedMembership}
                      onChange={(e) => {
                        setSelectedMembership(e.target.value);
                        setWelcomeFormData({ ...welcomeFormData, membership_type: e.target.value });
                      }}
                      required
                      disabled={loading}
                    >
                      {['Silver', 'TemanLoffee'].map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>
                )}
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Tipe Voucher <span className="text-red-500">*</span>
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.voucher_type : welcomeFormData.voucher_type}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, voucher_type: e.target.value })
                      : setWelcomeFormData({ ...welcomeFormData, voucher_type: e.target.value })
                    }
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
                    Kategori
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.category : welcomeFormData.category}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, category: e.target.value })
                      : setWelcomeFormData({ ...welcomeFormData, category: e.target.value })
                    }
                    placeholder={modalType === 'birthday' ? "Ulang Tahun" : "Welcome"}
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Nominal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.nominal : welcomeFormData.nominal}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, nominal: parseInt(e.target.value) || 0 })
                      : setWelcomeFormData({ ...welcomeFormData, nominal: parseInt(e.target.value) || 0 })
                    }
                    placeholder="10000"
                    min="0"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Point Price
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.point_price : welcomeFormData.point_price}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, point_price: parseInt(e.target.value) || 0 })
                      : setWelcomeFormData({ ...welcomeFormData, point_price: parseInt(e.target.value) || 0 })
                    }
                    placeholder="0"
                    min="0"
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
                    value={modalType === 'birthday' ? birthdayFormData.min_transaction : welcomeFormData.min_transaction}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, min_transaction: parseInt(e.target.value) || 0 })
                      : setWelcomeFormData({ ...welcomeFormData, min_transaction: parseInt(e.target.value) || 0 })
                    }
                    placeholder="25000"
                    min="0"
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Validity Days <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.validity_days : welcomeFormData.validity_days}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, validity_days: parseInt(e.target.value) || 1 })
                      : setWelcomeFormData({ ...welcomeFormData, validity_days: parseInt(e.target.value) || 1 })
                    }
                    placeholder={modalType === 'birthday' ? "7" : "30"}
                    min="1"
                    required
                    disabled={loading}
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Image URL
                  </label>
                  <input
                    type="url"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.image_url : welcomeFormData.image_url}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, image_url: e.target.value })
                      : setWelcomeFormData({ ...welcomeFormData, image_url: e.target.value })
                    }
                    placeholder={`https://example.com/default-${modalType}.jpg`}
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Created By
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    value={modalType === 'birthday' ? birthdayFormData.created_by : welcomeFormData.created_by}
                    onChange={(e) => modalType === 'birthday' 
                      ? setBirthdayFormData({ ...birthdayFormData, created_by: e.target.value })
                      : setWelcomeFormData({ ...welcomeFormData, created_by: e.target.value })
                    }
                    placeholder="admin"
                    disabled={loading}
                  />
                </div>
                
                <div className="flex items-center">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
                      checked={modalType === 'birthday' ? birthdayFormData.is_active : welcomeFormData.is_active}
                      onChange={(e) => modalType === 'birthday' 
                        ? setBirthdayFormData({ ...birthdayFormData, is_active: e.target.checked })
                        : setWelcomeFormData({ ...welcomeFormData, is_active: e.target.checked })
                      }
                      disabled={loading}
                    />
                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">Template aktif</span>
                  </label>
                </div>
              </div>
              
              <div className="flex justify-end space-x-2 pt-4 border-t border-gray-200 dark:border-gray-600">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-600"
                  disabled={loading}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save mr-2"></i>
                      {modalType === 'birthday' 
                        ? (birthdayTemplates[selectedGender]?.[selectedMembership] ? 'Update' : 'Buat')
                        : (editingWelcomeId ? 'Update' : 'Buat')
                      } Template
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-40">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 flex items-center gap-3">
            <i className="fas fa-spinner fa-spin text-blue-600 text-xl"></i>
            <span className="text-gray-700 dark:text-gray-300">Loading...</span>
          </div>
        </div>
      )}
    </div>
  );
}