import React, { useState, useEffect } from 'react';
import { database, storage } from '../../context/firebase';
import { ref as databaseRef, onValue, set } from 'firebase/database';
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

interface Banner {
  title: string;
  deskripsi?: string;
  uri: string;
  id?: string;
  uploadDate?: string;
}

const BannerManagement = () => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [newBanner, setNewBanner] = useState<File | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // Notification State
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  useEffect(() => {
    loadBanners();
  }, []);

  const loadBanners = () => {
    setLoading(true);
    const bannerRef = databaseRef(database, 'setting/0/banner');
    
    onValue(bannerRef, (snapshot) => {
      const data = snapshot.val();
      if (data && Array.isArray(data)) {
        setBanners(data);
      } else {
        setBanners([]);
      }
      setLoading(false);
    });
  };

  const showNotification = (message: string, type: "success" | "error" | "info" = "info") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        showNotification("Please select an image file", "error");
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        showNotification("File size must be less than 5MB", "error");
        return;
      }

      setNewBanner(file);
      
      // Create preview URL
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviewUrl(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTitleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewTitle(event.target.value);
  };

  const handleDescriptionChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewDescription(event.target.value);
  };

  const handleAddBanner = async () => {
    if (!newBanner || !newTitle.trim()) {
      showNotification("Please select an image and enter a title", "error");
      return;
    }

    setUploading(true);
    try {
      // Create unique filename with timestamp
      const timestamp = Date.now();
      const filename = `banner_${timestamp}_${newBanner.name}`;
      const storageReference = storageRef(storage, `banners/${filename}`);
      
      // Upload file
      await uploadBytes(storageReference, newBanner);
      const downloadURL = await getDownloadURL(storageReference);

      const newBannerData: Banner = {
        title: newTitle.trim(),
        deskripsi: newDescription.trim() || '',
        uri: downloadURL,
        id: `banner_${timestamp}`,
        uploadDate: new Date().toISOString()
      };

      const updatedBanners = [...banners, newBannerData];
      const bannerRef = databaseRef(database, 'setting/0/banner');
      await set(bannerRef, updatedBanners);

      setBanners(updatedBanners);
      resetForm();
      setShowAddModal(false);
      showNotification("Banner added successfully", "success");
    } catch (error) {
      console.error('Error adding banner:', error);
      showNotification("Failed to add banner", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleEditBanner = async () => {
    if (editIndex === null || !editTitle.trim()) {
      showNotification("Please enter a title", "error");
      return;
    }

    try {
      const updatedBanners = [...banners];
      updatedBanners[editIndex] = {
        ...updatedBanners[editIndex],
        title: editTitle.trim(),
        deskripsi: editDescription.trim() || ''
      };

      const bannerRef = databaseRef(database, 'setting/0/banner');
      await set(bannerRef, updatedBanners);

      setBanners(updatedBanners);
      setShowEditModal(false);
      setEditIndex(null);
      setEditTitle('');
      setEditDescription('');
      showNotification("Banner updated successfully", "success");
    } catch (error) {
      console.error('Error updating banner:', error);
      showNotification("Failed to update banner", "error");
    }
  };

  const handleDeleteBanner = async () => {
    if (deleteIndex === null) return;

    try {
      const bannerToDelete = banners[deleteIndex];
      
      // Try to delete from storage (optional, may fail if file doesn't exist)
      try {
        if (bannerToDelete.uri) {
          const imageRef = storageRef(storage, bannerToDelete.uri);
          await deleteObject(imageRef);
        }
      } catch (storageError) {
        console.warn('Could not delete file from storage:', storageError);
      }

      const updatedBanners = banners.filter((_, idx) => idx !== deleteIndex);
      const bannerRef = databaseRef(database, 'setting/0/banner');
      await set(bannerRef, updatedBanners);

      setBanners(updatedBanners);
      setShowDeleteModal(false);
      setDeleteIndex(null);
      showNotification("Banner deleted successfully", "success");
    } catch (error) {
      console.error('Error deleting banner:', error);
      showNotification("Failed to delete banner", "error");
    }
  };

  const resetForm = () => {
    setNewBanner(null);
    setNewTitle('');
    setNewDescription('');
    setPreviewUrl(null);
  };

  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  const openEditModal = (index: number) => {
    const banner = banners[index];
    setEditIndex(index);
    setEditTitle(banner.title);
    setEditDescription(banner.deskripsi || '');
    setShowEditModal(true);
  };

  const openDeleteModal = (index: number) => {
    setDeleteIndex(index);
    setShowDeleteModal(true);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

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

  const StatsCard = ({ title, value, color, icon }: {
    title: string;
    value: string | number;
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
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <Notification />
      
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Banner Management</h1>
        <p className="text-gray-600">Manage promotional banners for your application</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <StatsCard 
          title="Total Banners" 
          value={banners.length} 
          color="#3B82F6" 
          icon="images"
        />
        <StatsCard 
          title="Active Campaigns" 
          value={banners.length} 
          color="#10B981" 
          icon="bullhorn"
        />
        <StatsCard 
          title="Storage Used" 
          value={`${(banners.length * 0.5).toFixed(1)} MB`} 
          color="#F59E0B" 
          icon="hdd"
        />
      </div>

      {/* Actions */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Banner Gallery</h3>
            <p className="text-gray-600">Upload and manage your promotional banners</p>
          </div>
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
          >
            <i className="fas fa-plus mr-2"></i>
            Add New Banner
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-lg shadow-md p-8 text-center mb-6">
          <i className="fas fa-spinner fa-spin text-3xl text-blue-500 mb-4"></i>
          <p className="text-gray-600">Loading banners...</p>
        </div>
      )}

      {/* Banner Grid */}
      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {banners.map((banner, index) => (
            <div key={index} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-200">
              <div className="relative">
                <img 
                  src={banner.uri} 
                  alt={banner.title} 
                  className="w-full h-48 object-cover"
                  onError={(e) => {
                    e.currentTarget.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPkltYWdlIG5vdCBmb3VuZDwvdGV4dD48L3N2Zz4=';
                  }}
                />
                <div className="absolute top-2 right-2 flex gap-1">
                  <button
                    onClick={() => openEditModal(index)}
                    className="bg-blue-500 text-white p-2 rounded-full hover:bg-blue-600 transition-colors shadow-md"
                    title="Edit banner"
                  >
                    <i className="fas fa-edit text-sm"></i>
                  </button>
                  <button
                    onClick={() => openDeleteModal(index)}
                    className="bg-red-500 text-white p-2 rounded-full hover:bg-red-600 transition-colors shadow-md"
                    title="Delete banner"
                  >
                    <i className="fas fa-trash text-sm"></i>
                  </button>
                </div>
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-gray-900 mb-2 truncate" title={banner.title}>
                  {banner.title}
                </h3>
                {banner.deskripsi && (
                  <p className="text-sm text-gray-600 mb-2 line-clamp-2" title={banner.deskripsi}>
                    {banner.deskripsi}
                  </p>
                )}
                {banner.uploadDate && (
                  <p className="text-xs text-gray-500 mb-3">
                    <i className="fas fa-calendar mr-1"></i>
                    {formatDate(banner.uploadDate)}
                  </p>
                )}
                <div className="flex justify-between items-center">
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <i className="fas fa-check-circle mr-1"></i>
                    Active
                  </span>
                  <button
                    onClick={() => window.open(banner.uri, '_blank')}
                    className="text-blue-600 hover:text-blue-800 text-sm"
                    title="View full size"
                  >
                    <i className="fas fa-external-link-alt"></i>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && banners.length === 0 && (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <i className="fas fa-images text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No banners yet</h3>
          <p className="text-gray-600 mb-4">
            Start by uploading your first promotional banner
          </p>
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            <i className="fas fa-plus mr-2"></i>
            Add Your First Banner
          </button>
        </div>
      )}

      {/* Add Banner Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Add New Banner</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="space-y-4">
                {/* File Upload */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Banner Image <span className="text-red-500">*</span>
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors">
                    <input
                      type="file"
                      onChange={handleFileChange}
                      accept="image/*"
                      className="hidden"
                      id="banner-upload"
                    />
                    <label htmlFor="banner-upload" className="cursor-pointer">
                      {previewUrl ? (
                        <div>
                          <img src={previewUrl} alt="Preview" className="max-w-full h-32 mx-auto rounded mb-2" />
                          <p className="text-sm text-blue-600">Click to change image</p>
                        </div>
                      ) : (
                        <div>
                          <i className="fas fa-cloud-upload-alt text-3xl text-gray-400 mb-2"></i>
                          <p className="text-gray-600">Click to upload or drag and drop</p>
                          <p className="text-xs text-gray-500 mt-1">PNG, JPG, GIF up to 5MB</p>
                        </div>
                      )}
                    </label>
                  </div>
                </div>

                {/* Title Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Banner Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={handleTitleChange}
                    placeholder="Enter banner title..."
                    maxLength={50}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">{newTitle.length}/50 characters</p>
                </div>

                {/* Description Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={newDescription}
                    onChange={handleDescriptionChange}
                    placeholder="Enter banner description... (optional)"
                    maxLength={200}
                    rows={3}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                  <p className="text-xs text-gray-500 mt-1">{newDescription.length}/200 characters</p>
                </div>

                {/* Upload Guidelines */}
                <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                  <h4 className="text-sm font-medium text-blue-900 mb-1">Upload Guidelines</h4>
                  <ul className="text-xs text-blue-700 space-y-1">
                    <li>• Recommended size: 1200x400 pixels</li>
                    <li>• File format: PNG, JPG, GIF</li>
                    <li>• Maximum file size: 5MB</li>
                    <li>• Use high-quality images for best results</li>
                  </ul>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                  disabled={uploading}
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddBanner}
                  disabled={!newBanner || !newTitle.trim() || uploading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  {uploading ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Uploading...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-upload mr-2"></i>
                      Add Banner
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Banner Modal */}
      {showEditModal && editIndex !== null && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Edit Banner</h3>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="space-y-4">
                {/* Current Image Preview */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Current Banner Image
                  </label>
                  <div className="border border-gray-300 rounded-lg p-2">
                    <img 
                      src={banners[editIndex].uri} 
                      alt={banners[editIndex].title} 
                      className="w-full h-32 object-cover rounded"
                    />
                  </div>
                </div>

                {/* Title Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Banner Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Enter banner title..."
                    maxLength={50}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">{editTitle.length}/50 characters</p>
                </div>

                {/* Description Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Enter banner description... (optional)"
                    maxLength={200}
                    rows={3}
                    className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                  <p className="text-xs text-gray-500 mt-1">{editDescription.length}/200 characters</p>
                </div>

                {/* Info Note */}
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                  <p className="text-sm text-yellow-800">
                    <i className="fas fa-info-circle mr-1"></i>
                    Note: To change the image, please delete this banner and upload a new one.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleEditBanner}
                  disabled={!editTitle.trim()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  <i className="fas fa-save mr-2"></i>
                  Update Banner
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deleteIndex !== null && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm">
            <div className="p-6">
              <div className="flex items-center mb-4">
                <div className="flex-shrink-0">
                  <i className="fas fa-exclamation-triangle text-red-500 text-2xl"></i>
                </div>
                <div className="ml-3">
                  <h3 className="text-lg font-semibold text-gray-900">Delete Banner</h3>
                </div>
              </div>

              <p className="text-gray-600 mb-4">
                Are you sure you want to delete the banner "{banners[deleteIndex]?.title}"? 
                This action cannot be undone.
              </p>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteIndex(null);
                  }}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteBanner}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors flex items-center"
                >
                  <i className="fas fa-trash mr-2"></i>
                  Delete Banner
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BannerManagement;