import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  
  // Safely get location, fallback if not available
  let location;
  try {
    location = useLocation();
  } catch (error) {
    console.error('❌ ProtectedRoute: useLocation error, likely called outside Router context');
    location = { pathname: '/' };
  }

  console.log('🔍 ProtectedRoute Check:', {
    isAuthenticated,
    isLoading,
    currentPath: location?.pathname || 'unknown',
    userExists: !!user
  });

  if (isLoading) {
    console.log('⏳ ProtectedRoute: Still loading, showing loading screen');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    console.log('❌ ProtectedRoute: User not authenticated, redirecting to login');
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  console.log('✅ ProtectedRoute: User authenticated, allowing access');
  return <>{children}</>;
};
