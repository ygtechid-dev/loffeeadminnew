import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { database } from '../context/firebase'; // Sesuaikan path firebase config Anda
import { ref, onValue } from 'firebase/database';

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
  admin_role: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    console.log('🔄 AuthProvider: Initializing authentication...');
    
    // Load users from Firebase
    const userRef = ref(database, "adminlogin");
    const unsubscribe = onValue(userRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const userList = Object.keys(data).map((key) => ({
          uid: key,
          ...data[key],
        }));
        setUsers(userList);
        console.log(`✅ AuthProvider: Loaded ${userList.length} users from Firebase`);
      } else {
        console.log('⚠️ AuthProvider: No users found in Firebase');
      }
      
      // Check if user is already logged in (from localStorage)
      const savedUser = localStorage.getItem('authUser');
      if (savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser);
          console.log('🔍 AuthProvider: Found saved user in localStorage:', parsedUser.namaLengkap);
          setUser(parsedUser);
        } catch (error) {
          console.log('❌ AuthProvider: Invalid saved user data, clearing localStorage');
          localStorage.removeItem('authUser');
        }
      } else {
        console.log('ℹ️ AuthProvider: No saved user found in localStorage');
      }
      
      setIsLoading(false);
      console.log('✅ AuthProvider: Authentication initialization complete');
    }, (error) => {
      console.error('❌ AuthProvider: Firebase connection error:', error);
      setIsLoading(false);
    });

    return () => {
      console.log('🔄 AuthProvider: Cleaning up Firebase listener');
      unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    console.log('🔄 AuthProvider: Attempting login for:', email);
    setIsLoading(true);
    
    try {
      // Find user by email or phone number
      const foundUser = users.find(user => 
        (user.email && user.email.toLowerCase() === email.toLowerCase()) ||
        (user.handphone && user.handphone === email)
      );

      if (foundUser && foundUser.password === password) {
        console.log('✅ AuthProvider: Login successful for:', foundUser.namaLengkap);
        setUser(foundUser);
        localStorage.setItem('authUser', JSON.stringify(foundUser));
        setIsLoading(false);
        return true;
      } else {
        console.log('❌ AuthProvider: Login failed - Invalid credentials');
        setIsLoading(false);
        return false;
      }
    } catch (error) {
      console.error('❌ AuthProvider: Login error:', error);
      setIsLoading(false);
      return false;
    }
  };

  const logout = () => {
    console.log('🔄 AuthProvider: Logging out user');
    setUser(null);
    localStorage.removeItem('authUser');
    console.log('✅ AuthProvider: Logout complete');
  };

  // Debug logging
  useEffect(() => {
    console.log('🔍 AuthProvider State:', {
      isAuthenticated: !!user,
      userExists: !!user,
      isLoading,
      userName: user?.namaLengkap || 'None'
    });
  }, [user, isLoading]);

  const value: AuthContextType = {
    user,
    login,
    logout,
    isLoading,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
