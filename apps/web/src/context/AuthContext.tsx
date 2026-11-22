import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import type { UserDTO, AuthResponse } from '@classquiz/shared';

interface AuthContextType {
  user: UserDTO | null;
  token: string | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserDTO>;
  register: (name: string, email: string, password: string, role: 'teacher' | 'student') => Promise<UserDTO>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchCurrentUser = async () => {
    const token = localStorage.getItem('classquiz_access_token');
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: UserDTO }>('/api/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('classquiz_access_token');
      localStorage.removeItem('classquiz_refresh_token');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (email: string, password: string): Promise<UserDTO> => {
    const data = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    localStorage.setItem('classquiz_access_token', data.tokens.accessToken);
    localStorage.setItem('classquiz_refresh_token', data.tokens.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    role: 'teacher' | 'student'
  ): Promise<UserDTO> => {
    const data = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role }),
    });

    localStorage.setItem('classquiz_access_token', data.tokens.accessToken);
    localStorage.setItem('classquiz_refresh_token', data.tokens.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('classquiz_refresh_token');
    try {
      if (refreshToken) {
        await apiRequest('/api/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      }
    } catch {
      // Ignore logout API error
    } finally {
      localStorage.removeItem('classquiz_access_token');
      localStorage.removeItem('classquiz_refresh_token');
      setUser(null);
    }
  };

  const refreshProfile = async () => {
    await fetchCurrentUser();
  };

  const token = localStorage.getItem('classquiz_access_token');

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        accessToken: token,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
