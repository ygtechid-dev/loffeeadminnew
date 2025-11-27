import React, { useEffect, useState, useCallback } from "react";
import { database, storage } from "../../context/firebase";
import { ref, onValue, remove, set } from "firebase/database";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";

// Types
interface MembershipBenefit {
  id: string;
  membership_level: string;
  title: string;
  description: string;
  icon: string;
  order: number;
  active?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface MembershipCard {
  id: string;
  key?: string;
  level: string;
  minpoint: number;
  maxpoint: number;
  pict?: string;
}

interface MembershipLevel {
  id: string;
  name: string;
  level: string;
  color?: string;
  order?: number;
}

type TabType = 'benefits' | 'cards';

// Base URL for API
const BASE_URL = 'https://api.loffee.id/api';

const LEVEL_ORDER = { 
  Silver: 1, 
  Gold: 2, 
  Platinum: 3, 
  LoffeeFamily: 4 
};

const INITIAL_BENEFIT_FORM = {
  membership_level: "",
  title: "",
  description: "",
  icon: "",
  order: 1,
};

const INITIAL_CARD_FORM = {
  level: "",
  minpoint: 0,
  maxpoint: 0,
};

export default function MembershipManagementTable() {
  // State
  const [benefits, setBenefits] = useState<{ [key: string]: MembershipBenefit }>({});
  const [cards, setCards] = useState<{ [key: string]: MembershipCard }>({});
  const [membershipLevels, setMembershipLevels] = useState<MembershipLevel[]>([]);
  const [loadingLevels, setLoadingLevels] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('benefits');
  const [showBenefitModal, setShowBenefitModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [selectedBenefit, setSelectedBenefit] = useState<MembershipBenefit | null>(null);
  const [selectedCard, setSelectedCard] = useState<MembershipCard | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterLevel, setFilterLevel] = useState("");
  
  // Form State
  const [cardFormData, setCardFormData] = useState<Partial<MembershipCard>>(INITIAL_CARD_FORM);
  
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");

  // Effects
  useEffect(() => {
    loadMembershipLevels();
    loadBenefits();
    loadCards();
  }, []);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!showCardModal) {
      setCardFormData(INITIAL_CARD_FORM);
      setSelectedCard(null);
      setSelectedImage(null);
      setImagePreview("");
    }
  }, [showCardModal]);

  // API Functions
  const loadMembershipLevels = async () => {
    try {
      setLoadingLevels(true);
      const response = await fetch(`${BASE_URL}/membership-levels`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch membership levels');
      }
      
      const data = await response.json();
      if (data.success && data.data) {
        setMembershipLevels(data.data);
      } else {
        // Fallback to default levels if API fails
        console.warn('API failed, using fallback levels');
        setMembershipLevels([
          { id: '1', name: 'Silver', level: 'Silver', order: 1 },
          { id: '2', name: 'Gold', level: 'Gold', order: 2 },
          { id: '3', name: 'Platinum', level: 'Platinum', order: 3 },
          { id: '4', name: 'Loffee Family', level: 'LoffeeFamily', order: 4 }
        ]);
      }
    } catch (error) {
      console.error('Error loading membership levels:', error);
      // Fallback to default levels
      setMembershipLevels([
        { id: '1', name: 'Silver', level: 'Silver', order: 1 },
        { id: '2', name: 'Gold', level: 'Gold', order: 2 },
        { id: '3', name: 'Platinum', level: 'Platinum', order: 3 },
        { id: '4', name: 'Loffee Family', level: 'LoffeeFamily', order: 4 }
      ]);
    } finally {
      setLoadingLevels(false);
    }
  };

  // Data Loading Functions
  const loadBenefits = () => {
    const benefitsRef = ref(database, "membership_benefits");
    onValue(benefitsRef, (snapshot) => {
      setBenefits(snapshot.val() || {});
    }, (error) => {
      console.error("Error loading benefits:", error);
    });
  };

  const loadCards = () => {
    const cardsRef = ref(database, "membership_card");
    onValue(cardsRef, (snapshot) => {
      const rawData = snapshot.val() || {};
      const processedCards: { [key: string]: MembershipCard } = {};
      
      Object.keys(rawData).forEach(key => {
        const card = rawData[key];
        const cardId = card.id || key;
        processedCards[cardId] = { ...card, id: cardId, key };
      });
      
      setCards(processedCards);
    }, (error) => {
      console.error("Error loading cards:", error);
    });
  };

  // Utility Functions
  const getMembershipBadgeColor = (level: string) => {
    const colors = {
      silver: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
      gold: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
      platinum: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
      loffeefamily: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
    };
    return colors[level?.toLowerCase() as keyof typeof colors] || colors.silver;
  };

  const getInitials = (text: string) => {
    return text
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const sortByLevel = <T extends { level?: string; membership_level?: string }>(items: T[]) => {
    return items.sort((a, b) => {
      const levelA = a.level || a.membership_level || '';
      const levelB = b.level || b.membership_level || '';
      return (LEVEL_ORDER[levelA as keyof typeof LEVEL_ORDER] || 5) - 
             (LEVEL_ORDER[levelB as keyof typeof LEVEL_ORDER] || 5);
    });
  };

  // Filter Functions
  const filteredBenefits = Object.values(benefits).filter(benefit => {
    const matchesSearch = benefit.title?.toLowerCase().includes(searchTerm) ||
                         benefit.description?.toLowerCase().includes(searchTerm);
    const matchesLevel = !filterLevel || benefit.membership_level === filterLevel;
    return matchesSearch && matchesLevel;
  });

  const filteredCards = Object.values(cards).filter(card => {
    return !filterLevel || card.level === filterLevel;
  });

  // Event Handlers
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value.toLowerCase());
  };

  const handleLevelFilter = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFilterLevel(e.target.value);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onload = (e) => setImagePreview(e.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  // Modal Functions
  const openAddBenefitModal = () => {
    setSelectedBenefit(null);
    setShowBenefitModal(true);
  };

  const openEditBenefitModal = (benefit: MembershipBenefit) => {
    setSelectedBenefit(benefit);
    setShowBenefitModal(true);
  };

  const openAddCardModal = () => {
    setSelectedCard(null);
    setCardFormData({ ...INITIAL_CARD_FORM });
    setSelectedImage(null);
    setImagePreview("");
    setShowCardModal(true);
  };

  const openEditCardModal = (card: MembershipCard) => {
    setSelectedCard(card);
    setCardFormData({
      level: card.level || "",
      minpoint: card.minpoint || 0,
      maxpoint: card.maxpoint || 0,
    });
    setImagePreview(card.pict || "");
    setShowCardModal(true);
  };

// Separate BenefitModal component to prevent re-renders
const BenefitModal: React.FC<{
  show: boolean;
  onClose: () => void;
  onSubmit: (data: Partial<MembershipBenefit>) => void;
  initialData?: MembershipBenefit | null;
  isEdit: boolean;
  membershipLevels: MembershipLevel[];
  loadingLevels: boolean;
}> = ({ show, onClose, onSubmit, initialData, isEdit, membershipLevels, loadingLevels }) => {
  const [formData, setFormData] = useState<Partial<MembershipBenefit>>(INITIAL_BENEFIT_FORM);

  useEffect(() => {
    if (show) {
      if (isEdit && initialData) {
        setFormData({
          membership_level: initialData.membership_level || "",
          title: initialData.title || "",
          description: initialData.description || "",
          icon: initialData.icon || "",
          order: initialData.order || 1,
        });
      } else {
        setFormData({ ...INITIAL_BENEFIT_FORM });
      }
    }
  }, [show, isEdit, initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
      <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            {isEdit ? 'Edit Benefit' : 'Add New Benefit'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Membership Level *
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={formData.membership_level || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, membership_level: e.target.value }))}
              required
              disabled={loadingLevels}
            >
              <option value="">
                {loadingLevels ? 'Loading levels...' : 'Select Level'}
              </option>
              {membershipLevels
                .sort((a, b) => (a.order || 0) - (b.order || 0))
                .map(level => (
                  <option key={level.id} value={level.level}>
                    {level.name}
                  </option>
                ))
              }
            </select>
            {loadingLevels && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                <i className="fas fa-spinner fa-spin mr-1"></i>
                Loading membership levels from API...
              </p>
            )}
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Benefit Title *
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={formData.title || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Special Discount"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Icon Name
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={formData.icon || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, icon: e.target.value }))}
              placeholder="e.g., percentage, star, gift"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Order *
            </label>
            <input
              type="number"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={formData.order || 1}
              onChange={(e) => setFormData(prev => ({ ...prev, order: parseInt(e.target.value) || 1 }))}
              min="1"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description *
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              rows={3}
              value={formData.description || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe the benefit in detail"
              required
            />
          </div>
          
          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              disabled={loadingLevels}
            >
              {isEdit ? 'Update' : 'Add'} Benefit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

  // CRUD Functions
  const handleBenefitSubmit = async (formData: Partial<MembershipBenefit>) => {
    try {
      const id = selectedBenefit?.id || 'benefit_' + Date.now();
      const benefitData: MembershipBenefit = {
        ...formData,
        id,
        active: true,
        created_at: selectedBenefit?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as MembershipBenefit;

      await set(ref(database, `membership_benefits/${id}`), benefitData);
      
      setShowBenefitModal(false);
      alert(selectedBenefit ? "Benefit updated successfully!" : "Benefit added successfully!");
    } catch (error) {
      console.error("Error saving benefit:", error);
      alert("Error saving benefit");
    }
  };

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      let imageUrl = selectedCard?.pict || "";
      
      if (selectedImage) {
        const imageRef = storageRef(storage, `membership_cards/${Date.now()}_${selectedImage.name}`);
        const uploadResult = await uploadBytes(imageRef, selectedImage);
        imageUrl = await getDownloadURL(uploadResult.ref);
      }

      const firebaseKey = selectedCard?.key || 'card_' + Date.now();
      const cardData = {
        ...cardFormData,
        id: selectedCard?.id || firebaseKey,
        pict: imageUrl,
      };

      await set(ref(database, `membership_card/${firebaseKey}`), cardData);
      
      setShowCardModal(false);
      alert(selectedCard ? "Card updated successfully!" : "Card added successfully!");
    } catch (error) {
      console.error("Error saving card:", error);
      alert("Error saving card");
    }
  };

  const deleteBenefit = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this benefit?")) {
      try {
        await remove(ref(database, `membership_benefits/${id}`));
        alert("Benefit deleted successfully!");
      } catch (error) {
        console.error("Error deleting benefit:", error);
        alert("Error deleting benefit");
      }
    }
  };

  const deleteCard = async (cardId: string) => {
    const card = cards[cardId];
    if (!card) return;

    if (window.confirm("Are you sure you want to delete this membership card?")) {
      try {
        const firebaseKey = card.key || cardId;
        await remove(ref(database, `membership_card/${firebaseKey}`));
        alert("Card deleted successfully!");
      } catch (error) {
        console.error("Error deleting card:", error);
        alert("Error deleting card");
      }
    }
  };

  // Components
  const Badge: React.FC<{ children: React.ReactNode; className?: string }> = ({ 
    children, 
    className = "" 
  }) => (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  );

  const TabButton: React.FC<{ 
    tab: TabType; 
    label: string; 
    icon: string; 
    count: number; 
    isActive: boolean;
    onClick: () => void;
  }> = ({label, icon, count, isActive, onClick }) => (
    <button
      className={`px-4 py-2 rounded-md font-medium transition-colors ${
        isActive
          ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm'
          : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
      }`}
      onClick={onClick}
    >
      <i className={`fas fa-${icon} mr-2`}></i>
      {label} ({count})
    </button>
  );

  const Modal: React.FC<{ 
    show: boolean; 
    onClose: () => void; 
    title: string; 
    children: React.ReactNode;
  }> = ({ show, onClose, title, children }) => {
    if (!show) return null;

    return (
      <div className="fixed inset-0 flex items-center justify-center z-50 bg-gray-900 bg-opacity-50 p-4">
        <div className="bg-white rounded-lg shadow-lg p-6 w-96 max-h-[80vh] overflow-y-auto dark:bg-gray-800 mt-16 mb-8">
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

  const FormField: React.FC<{
    label: string;
    required?: boolean;
    children: React.ReactNode;
  }> = ({ label, required = false, children }) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label} {required && '*'}
      </label>
      {children}
    </div>
  );

  const ActionButton: React.FC<{
    variant: 'edit' | 'delete';
    onClick: () => void;
  }> = ({ variant, onClick }) => {
    const config = {
      edit: {
        icon: 'fas fa-edit',
        text: 'Edit',
        className: 'text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40'
      },
      delete: {
        icon: 'fas fa-trash',
        text: 'Delete',
        className: 'text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40'
      }
    };

    return (
      <button
        className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1 ${config[variant].className}`}
        onClick={onClick}
      >
        <i className={config[variant].icon}></i>
        <span className="hidden sm:inline">{config[variant].text}</span>
      </button>
    );
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen dark:bg-gray-900">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Membership Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage membership benefits and cards for different tiers
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-gray-100 dark:bg-gray-700 p-1 rounded-lg inline-flex">
        <TabButton
          tab="benefits"
          label="Benefits"
          icon="star"
          count={Object.keys(benefits).length}
          isActive={activeTab === 'benefits'}
          onClick={() => setActiveTab('benefits')}
        />
        <TabButton
          tab="cards"
          label="Cards"
          icon="id-card"
          count={Object.keys(cards).length}
          isActive={activeTab === 'cards'}
          onClick={() => setActiveTab('cards')}
        />
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          onClick={activeTab === 'benefits' ? openAddBenefitModal : openAddCardModal}
        >
          <i className="fas fa-plus mr-2"></i>
          Add {activeTab === 'benefits' ? 'Benefit' : 'Card'}
        </button>

        <input
          type="text"
          placeholder={`Search ${activeTab}...`}
          value={searchTerm}
          onChange={handleSearch}
          className="flex-1 max-w-md px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
        />

        <select
          value={filterLevel}
          onChange={handleLevelFilter}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          disabled={loadingLevels}
        >
          <option value="">
            {loadingLevels ? 'Loading...' : 'All Levels'}
          </option>
          {membershipLevels
            .sort((a, b) => (a.order || 0) - (b.order || 0))
            .map(level => (
              <option key={level.id} value={level.level}>
                {level.name}
              </option>
            ))
          }
        </select>
      </div>

      {/* Table Container */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-600 dark:bg-gray-800 shadow-lg">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full">
            {/* Benefits Table */}
            {activeTab === 'benefits' && (
              <>
                <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Benefit
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Level
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Order
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                  {filteredBenefits.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        No benefits found
                      </td>
                    </tr>
                  ) : (
                    sortByLevel(filteredBenefits)
                      .sort((a, b) => (a.order || 0) - (b.order || 0))
                      .map((benefit) => (
                        <tr key={benefit.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
                                {benefit.icon ? (
                                  <i className={`fas fa-${benefit.icon}`}></i>
                                ) : (
                                  getInitials(benefit.title || 'B')
                                )}
                              </div>
                              <div>
                                <div className="text-sm font-medium text-gray-900 dark:text-white">
                                  {benefit.title}
                                </div>
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                  Icon: {benefit.icon || 'None'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <Badge className={getMembershipBadgeColor(benefit.membership_level)}>
                              {membershipLevels.find(level => level.level === benefit.membership_level)?.name || benefit.membership_level}
                            </Badge>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-900 dark:text-white max-w-xs truncate">
                              {benefit.description}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900 dark:text-white">
                              {benefit.order}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex gap-3">
                              <ActionButton 
                                variant="edit" 
                                onClick={() => openEditBenefitModal(benefit)} 
                              />
                              <ActionButton 
                                variant="delete" 
                                onClick={() => deleteBenefit(benefit.id)} 
                              />
                            </div>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </>
            )}

            {/* Cards Table */}
            {activeTab === 'cards' && (
              <>
                <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Level
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Points Range
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Card Image
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
                  {filteredCards.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        No cards found
                      </td>
                    </tr>
                  ) : (
                    sortByLevel(filteredCards).map((card) => (
                      <tr key={card.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge className={getMembershipBadgeColor(card.level)}>
                            {membershipLevels.find(level => level.level === card.level)?.name || card.level}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900 dark:text-white">
                            {card.minpoint.toLocaleString()} - {card.maxpoint.toLocaleString()} pts
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {card.pict ? (
                            <img 
                              src={card.pict} 
                              alt={`${card.level} card`}
                              className="w-20 h-12 object-cover rounded-lg border border-gray-200 dark:border-gray-600"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-20 h-12 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center text-gray-400 text-xs">
                              No Image
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex gap-3">
                            <ActionButton 
                              variant="edit" 
                              onClick={() => openEditCardModal(card)} 
                            />
                            <ActionButton 
                              variant="delete" 
                              onClick={() => deleteCard(card.id)} 
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </>
            )}
          </table>
        </div>
      </div>

      {/* Benefit Modal */}
      <BenefitModal
        show={showBenefitModal}
        onClose={() => setShowBenefitModal(false)}
        onSubmit={handleBenefitSubmit}
        initialData={selectedBenefit}
        isEdit={!!selectedBenefit}
        membershipLevels={membershipLevels}
        loadingLevels={loadingLevels}
      />

      {/* Card Modal */}
      <Modal
        show={showCardModal}
        onClose={() => setShowCardModal(false)}
        title={selectedCard ? 'Edit Card' : 'Add New Card'}
      >
        <form onSubmit={handleCardSubmit} className="space-y-4">
          <FormField label="Level" required>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={cardFormData.level || ''}
              onChange={(e) => setCardFormData(prev => ({ ...prev, level: e.target.value }))}
              required
              disabled={loadingLevels}
            >
              <option value="">
                {loadingLevels ? 'Loading levels...' : 'Select Level'}
              </option>
              {membershipLevels
                .sort((a, b) => (a.order || 0) - (b.order || 0))
                .map(level => (
                  <option key={level.id} value={level.level}>
                    {level.name}
                  </option>
                ))
              }
            </select>
            {loadingLevels && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                <i className="fas fa-spinner fa-spin mr-1"></i>
                Loading membership levels from API...
              </p>
            )}
          </FormField>
          
          <FormField label="Min Points" required>
            <input
              type="number"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={cardFormData.minpoint || 0}
              onChange={(e) => setCardFormData(prev => ({ ...prev, minpoint: parseInt(e.target.value) || 0 }))}
              min="0"
              required
            />
          </FormField>
          
          <FormField label="Max Points" required>
            <input
              type="number"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              value={cardFormData.maxpoint || 0}
              onChange={(e) => setCardFormData(prev => ({ ...prev, maxpoint: parseInt(e.target.value) || 0 }))}
              min="0"
              required
            />
          </FormField>
          
          <FormField label="Card Image">
            <div className="space-y-2">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:border-gray-600 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
              {imagePreview && (
                <div className="mt-2">
                  <img 
                    src={imagePreview} 
                    alt="Preview" 
                    className="w-32 h-20 object-cover rounded-lg border border-gray-200 dark:border-gray-600"
                  />
                </div>
              )}
            </div>
          </FormField>
          
          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-600 dark:text-gray-300 dark:hover:bg-gray-500"
              onClick={() => setShowCardModal(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
              disabled={loadingLevels}
            >
              {selectedCard ? 'Update' : 'Add'} Card
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}