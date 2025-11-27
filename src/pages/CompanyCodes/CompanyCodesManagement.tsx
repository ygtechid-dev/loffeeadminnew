import React, { useEffect, useState, useRef } from "react";

// Types
interface CompanyCode {
  id: string;
  company_code: string;
  nama_company: string;
  status: 'unused' | 'used';
  user_used?: string;
  used_date?: string;
  created_at: string;
  updated_at?: string;
}

interface CompanyCodeStats {
  total_codes: number;
  unused_codes: number;
  used_codes: number;
  usage_percentage: number;
}

interface BulkCreateResult {
  created: CompanyCode[];
  errors: Array<{ company: string; error: string }>;
  summary: {
    total_requested: number;
    successful: number;
    failed: number;
  };
}

// Constants
const STATUS_COLORS = {
  unused: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  used: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
};

const ITEMS_PER_PAGE = 50; // Increased from 20 to 50

export default function CompanyCodesManagement() {
  // State
  const [companyCodes, setCompanyCodes] = useState<CompanyCode[]>([]);
  const [allCompanyCodes, setAllCompanyCodes] = useState<CompanyCode[]>([]); // Store all data
  const [filteredCodes, setFilteredCodes] = useState<CompanyCode[]>([]);
  const [stats, setStats] = useState<CompanyCodeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  
  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<'all' | 'unused' | 'used'>('all');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedCode, setSelectedCode] = useState<CompanyCode | null>(null);
  
  // Refs for UNCONTROLLED INPUTS
  const createCompanyNameRef = useRef<HTMLInputElement>(null);
  const createCompanyCodeRef = useRef<HTMLInputElement>(null);
  const editCompanyNameRef = useRef<HTMLInputElement>(null);
  const editCompanyCodeRef = useRef<HTMLInputElement>(null);
  const bulkTextareaRef = useRef<HTMLTextAreaElement>(null);
  
  // Loading states
  const [bulkLoading, setBulkLoading] = useState(false);
  
  // Base URL
  const BASE_URL = 'https://api.loffee.id/api';

  // Load data on component mount
  useEffect(() => {
    loadAllCompanyCodes(); // Load all data at once
    loadStats();
  }, []);

  // Calculate stats whenever data changes
  useEffect(() => {
    if (allCompanyCodes.length > 0) {
      calculateLocalStats();
    }
  }, [allCompanyCodes]);

  // Filter and paginate data
  useEffect(() => {
    let filtered = allCompanyCodes.filter(code => {
      const matchesSearch = 
        code.nama_company.toLowerCase().includes(searchTerm.toLowerCase()) ||
        code.company_code.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || code.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });

    setFilteredCodes(filtered);
    setTotalPages(Math.ceil(filtered.length / ITEMS_PER_PAGE));
    
    // Reset to page 1 when filters change
    if (currentPage > Math.ceil(filtered.length / ITEMS_PER_PAGE)) {
      setCurrentPage(1);
    }
  }, [allCompanyCodes, searchTerm, statusFilter, currentPage]);

  // API Functions
  const loadAllCompanyCodes = async () => {
    try {
      setLoading(true);
      // Load all data without pagination to avoid hiding data
      const response = await fetch(`${BASE_URL}/company-codes?limit=1000&offset=0`);
      
      if (!response.ok) throw new Error('Failed to fetch company codes');
      
      const data = await response.json();
      if (data.success) {
        setAllCompanyCodes(data.data);
        setCompanyCodes(data.data);
        // Calculate stats immediately after loading data
        calculateStatsFromData(data.data);
      } else {
        setError(data.message || 'Failed to load company codes');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('Error loading company codes:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateLocalStats = () => {
    if (allCompanyCodes.length > 0) {
      calculateStatsFromData(allCompanyCodes);
    }
  };

  const calculateStatsFromData = (data: CompanyCode[]) => {
    const unusedCount = data.filter(code => code.status === 'unused').length;
    const usedCount = data.filter(code => code.status === 'used').length;
    const totalCount = data.length;
    
    const calculatedStats = {
      total_codes: totalCount,
      unused_codes: unusedCount,
      used_codes: usedCount,
      usage_percentage: totalCount > 0 ? (usedCount / totalCount) * 100 : 0
    };
    
    setStats(calculatedStats);
    console.log('Calculated stats:', calculatedStats); // Debug log
  };

  const loadStats = async () => {
    try {
      const response = await fetch(`${BASE_URL}/company-codes/stats/summary`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      
      const data = await response.json();
      if (data.success) {
        setStats(data.data);
        console.log('Stats from API:', data.data); // Debug log
      } else {
        console.log('Stats API failed, will calculate locally');
      }
    } catch (err) {
      console.error('Error loading stats from API:', err);
      console.log('Will calculate stats locally instead');
    }
  };

  const createCompanyCode = async () => {
    try {
      const formData = {
        nama_company: createCompanyNameRef.current?.value || '',
        company_code: createCompanyCodeRef.current?.value || ''
      };

      const response = await fetch(`${BASE_URL}/company-codes/admin/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to create company code');
      }
      
      await loadAllCompanyCodes();
      await loadStats();
      setShowCreateModal(false);
      
      // Clear inputs
      if (createCompanyNameRef.current) createCompanyNameRef.current.value = '';
      if (createCompanyCodeRef.current) createCompanyCodeRef.current.value = '';
      
      alert('Company code created successfully!');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create company code');
    }
  };

  const bulkCreateCompanyCodes = async () => {
    try {
      setBulkLoading(true);
      const bulkText = bulkTextareaRef.current?.value || '';
      const companies = bulkText
        .split('\n')
        .map(company => company.trim())
        .filter(company => company.length > 0);

      if (companies.length === 0) {
        alert('Please enter at least one company name');
        return;
      }

      const response = await fetch(`${BASE_URL}/company-codes/admin/bulk-create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companies })
      });
      
      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to bulk create company codes');
      }
      
      setBulkResult(data.data);
      await loadAllCompanyCodes();
      // Stats will be calculated automatically by useEffect
      
      return data.data;
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to bulk create company codes');
    } finally {
      setBulkLoading(false);
    }
  };

  const updateCompanyCode = async () => {
    if (!selectedCode) return;
    
    try {
      const updatedData = {
        nama_company: editCompanyNameRef.current?.value || selectedCode.nama_company,
        company_code: editCompanyCodeRef.current?.value || selectedCode.company_code
      };

      const response = await fetch(`${BASE_URL}/company-codes/admin/${selectedCode.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedData)
      });
      
      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to update company code');
      }
      
      await loadAllCompanyCodes();
      setShowEditModal(false);
      setSelectedCode(null);
      alert('Company code updated successfully!');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update company code');
    }
  };

  const deleteCompanyCode = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this company code?')) {
      return;
    }
    
    try {
      const response = await fetch(`${BASE_URL}/company-codes/admin/${id}`, {
        method: 'DELETE'
      });
      
      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete company code');
      }
      
      await loadAllCompanyCodes();
      // Stats will be calculated automatically by useEffect
      alert('Company code deleted successfully!');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete company code');
    }
  };

  const resetCompanyCode = async (id: string) => {
    if (!window.confirm('Are you sure you want to reset this company code? This will make it unused again.')) {
      return;
    }
    
    try {
      const response = await fetch(`${BASE_URL}/company-codes/admin/reset/${id}`, {
        method: 'POST'
      });
      
      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to reset company code');
      }
      
      await loadAllCompanyCodes();
      // Stats will be calculated automatically by useEffect
      alert('Company code reset successfully!');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to reset company code');
    }
  };

  // Result state for bulk operations
  const [bulkResult, setBulkResult] = useState<BulkCreateResult | null>(null);

  // Event Handlers
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createCompanyCode();
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await bulkCreateCompanyCodes();
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCompanyCode();
  };

  // Helper functions for bulk operations
  const addSampleData = () => {
    if (bulkTextareaRef.current) {
      bulkTextareaRef.current.value = `PT. Contoh Perusahaan 1
PT. Contoh Perusahaan 2
CV. Contoh Perusahaan 3
UD. Contoh Perusahaan 4
Toko Contoh 5`;
    }
  };

  const clearBulkInput = () => {
    if (bulkTextareaRef.current) {
      bulkTextareaRef.current.value = '';
    }
  };

  // Utility Functions
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert(`Copied: ${text}`);
  };

  // Components
  const StatsCard: React.FC<{
    title: string;
    value: number | string;
    icon: string;
    color: string;
  }> = ({ title, value, icon, color }) => (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center">
        <div className={`p-3 rounded-lg ${color}`}>
          <i className={`fas fa-${icon} text-white`}></i>
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
      </div>
    </div>
  );

  const Badge: React.FC<{ status: 'unused' | 'used' }> = ({ status }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[status]}`}>
      <span className={`w-1.5 h-1.5 mr-1.5 rounded-full ${status === 'unused' ? 'bg-green-400' : 'bg-gray-400'}`}></span>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );

  const Modal: React.FC<{
    show: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    size?: 'sm' | 'md' | 'lg';
  }> = ({ show, onClose, title, children, size = 'md' }) => {
    if (!show) return null;

    const sizeClasses = {
      sm: 'max-w-md',
      md: 'max-w-lg',
      lg: 'max-w-2xl'
    };

    return (
      <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
        <div className={`bg-white rounded-lg shadow-lg p-6 w-full ${sizeClasses[size]} max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8`}>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
          {children}
        </div>
      </div>
    );
  };

  // Improved Action Button with text labels and better sizing
  const ActionButton: React.FC<{
    variant: 'view' | 'edit' | 'delete' | 'reset' | 'copy';
    onClick: () => void;
    disabled?: boolean;
    showText?: boolean;
  }> = ({ variant, onClick, disabled = false, showText = true }) => {
    const config = {
      view: {
        icon: 'fas fa-eye',
        text: 'View',
        className: 'text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400'
      },
      edit: {
        icon: 'fas fa-edit',
        text: 'Edit',
        className: 'text-green-600 bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400'
      },
      delete: {
        icon: 'fas fa-trash',
        text: 'Delete',
        className: 'text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400'
      },
      reset: {
        icon: 'fas fa-undo',
        text: 'Reset',
        className: 'text-orange-600 bg-orange-50 hover:bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400'
      },
      copy: {
        icon: 'fas fa-copy',
        text: 'Copy',
        className: 'text-purple-600 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20 dark:text-purple-400'
      }
    };

    return (
      <button
        className={`px-3 py-2 rounded-md transition-colors text-xs font-medium flex items-center gap-1.5 ${config[variant].className} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        onClick={onClick}
        disabled={disabled}
        title={config[variant].text}
      >
        <i className={config[variant].icon}></i>
        {showText && <span>{config[variant].text}</span>}
      </button>
    );
  };

  const Pagination: React.FC = () => (
    <div className="flex items-center justify-between px-6 py-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
      <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
        Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredCodes.length)} of {filteredCodes.length} results
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
          disabled={currentPage === 1}
          className="px-3 py-1 rounded-md border border-gray-300 text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-gray-600 dark:hover:bg-gray-700 dark:text-white"
        >
          Previous
        </button>
        <span className="px-3 py-1 text-sm text-gray-700 dark:text-gray-300">
          Page {currentPage} of {totalPages}
        </span>
        <button
          onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
          disabled={currentPage === totalPages}
          className="px-3 py-1 rounded-md border border-gray-300 text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-gray-600 dark:hover:bg-gray-700 dark:text-white"
        >
          Next
        </button>
      </div>
    </div>
  );

  const paginatedCodes = filteredCodes.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Company Codes Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage company access codes and track their usage
        </p>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <StatsCard
            title="Total Codes"
            value={stats.total_codes}
            icon="code"
            color="bg-blue-500"
          />
          <StatsCard
            title="Unused Codes"
            value={stats.unused_codes}
            icon="circle"
            color="bg-green-500"
          />
          <StatsCard
            title="Used Codes"
            value={stats.used_codes}
            icon="check-circle"
            color="bg-gray-500"
          />
          <StatsCard
            title="Usage Rate"
            value={`${stats.usage_percentage.toFixed(1)}%`}
            icon="chart-line"
            color="bg-purple-500"
          />
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col lg:flex-row gap-4 mb-6">
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <i className="fas fa-plus mr-2"></i>
            Add Single
          </button>
          <button
            onClick={() => setShowBulkModal(true)}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
          >
            <i className="fas fa-upload mr-2"></i>
            Bulk Create
          </button>
        </div>

        <div className="flex flex-1 gap-4">
          <input
            type="text"
            placeholder="Search company name or code..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1); // Reset to first page when searching
            }}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setCurrentPage(1); // Reset to first page when filtering
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          >
            <option value="all">All Status</option>
            <option value="unused">Unused</option>
            <option value="used">Used</option>
          </select>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 dark:bg-red-900/20 dark:border-red-900 dark:text-red-400">
          <i className="fas fa-exclamation-triangle mr-2"></i>
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        {loading ? (
          <div className="p-8 text-center">
            <i className="fas fa-spinner fa-spin text-2xl text-gray-400 mb-2"></i>
            <p className="text-gray-500 dark:text-gray-400">Loading company codes...</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Company
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Code
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Usage Info
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                  {paginatedCodes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        No company codes found
                      </td>
                    </tr>
                  ) : (
                    paginatedCodes.map((code) => (
                      <tr key={code.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {code.nama_company}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <code className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-sm font-mono">
                              {code.company_code}
                            </code>
                            <ActionButton
                              variant="copy"
                              onClick={() => copyToClipboard(code.company_code)}
                              showText={false}
                            />
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Badge status={code.status} />
                        </td>
                        <td className="px-6 py-4">
                          {code.status === 'used' && code.used_date ? (
                            <div className="text-sm text-gray-600 dark:text-gray-400">
                              <div>Used: {formatDate(code.used_date)}</div>
                              {code.user_used && (
                                <div className="text-xs">By: {code.user_used}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-600 dark:text-gray-400">
                            {formatDate(code.created_at)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            <ActionButton
                              variant="edit"
                              onClick={() => {
                                setSelectedCode(code);
                                setShowEditModal(true);
                              }}
                            />
                            {code.status === 'used' && (
                              <ActionButton
                                variant="reset"
                                onClick={() => resetCompanyCode(code.id)}
                              />
                            )}
                            <ActionButton
                              variant="delete"
                              onClick={() => deleteCompanyCode(code.id)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && <Pagination />}
          </>
        )}
      </div>

      {/* Create Modal - UNCONTROLLED INPUTS */}
      <Modal
        show={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Company Code"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Company Name *
            </label>
            <input
              ref={createCompanyNameRef}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              placeholder="Enter company name"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Company Code (optional)
            </label>
            <input
              ref={createCompanyCodeRef}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              placeholder="Leave empty to auto-generate"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              If left empty, a code will be automatically generated
            </p>
          </div>
          
          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Create Code
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Create Modal - UNCONTROLLED TEXTAREA */}
      <Modal
        show={showBulkModal}
        onClose={() => {
          setShowBulkModal(false);
          if (bulkTextareaRef.current) bulkTextareaRef.current.value = '';
          setBulkResult(null);
        }}
        title="Bulk Create Company Codes"
        size="lg"
      >
        {!bulkResult ? (
          <form onSubmit={handleBulkSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Company Names (one per line) *
              </label>
              
              <div className="flex gap-2 mb-2">
                <button
                  type="button"
                  onClick={addSampleData}
                  className="px-3 py-1 text-xs bg-blue-50 text-blue-600 rounded hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
                >
                  Add Sample Data
                </button>
                <button
                  type="button"
                  onClick={clearBulkInput}
                  className="px-3 py-1 text-xs bg-gray-50 text-gray-600 rounded hover:bg-gray-100 dark:bg-gray-900/20 dark:text-gray-400"
                >
                  Clear
                </button>
              </div>
              
              <textarea
                ref={bulkTextareaRef}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                rows={8}
                placeholder="Enter company names, one per line..."
                required
              />
              
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Enter each company name on a separate line. Company codes will be automatically generated.
              </p>
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bulkLoading}
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                {bulkLoading ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Creating...
                  </>
                ) : (
                  'Create Codes'
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 dark:bg-green-900/20 dark:border-green-900">
              <h3 className="font-medium text-green-800 dark:text-green-400 mb-2">
                Bulk Creation Summary
              </h3>
              <div className="text-sm text-green-700 dark:text-green-300">
                <p>Total Requested: {bulkResult.summary.total_requested}</p>
                <p>Successful: {bulkResult.summary.successful}</p>
                <p>Failed: {bulkResult.summary.failed}</p>
              </div>
            </div>
            
            {bulkResult.created.length > 0 && (
              <div>
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">
                  Created Codes ({bulkResult.created.length})
                </h4>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {bulkResult.created.map((code) => (
                    <div key={code.id} className="text-sm bg-gray-50 dark:bg-gray-700 p-2 rounded">
                      <span className="font-mono text-blue-600 dark:text-blue-400">
                        {code.company_code}
                      </span>
                      {' - '}
                      <span className="text-gray-700 dark:text-gray-300">
                        {code.nama_company}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {bulkResult.errors.length > 0 && (
              <div>
                <h4 className="font-medium text-red-600 dark:text-red-400 mb-2">
                  Errors ({bulkResult.errors.length})
                </h4>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {bulkResult.errors.map((error, index) => (
                    <div key={index} className="text-sm bg-red-50 dark:bg-red-900/20 p-2 rounded">
                      <span className="font-medium text-red-700 dark:text-red-400">
                        {error.company}
                      </span>
                      {': '}
                      <span className="text-red-600 dark:text-red-300">
                        {error.error}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowBulkModal(false);
                  setBulkResult(null);
                  if (bulkTextareaRef.current) bulkTextareaRef.current.value = '';
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Modal - UNCONTROLLED INPUTS */}
      <Modal
        show={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedCode(null);
        }}
        title="Edit Company Code"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Company Name *
            </label>
            <input
              ref={editCompanyNameRef}
              type="text"
              defaultValue={selectedCode?.nama_company || ''}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Company Code *
            </label>
            <input
              ref={editCompanyCodeRef}
              type="text"
              defaultValue={selectedCode?.company_code || ''}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              required
            />
          </div>
          
          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              Update Code
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}