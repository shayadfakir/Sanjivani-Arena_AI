import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../api/client';
import type { UserDTO, AuthResponse } from '@classquiz/shared';

interface AuthContextType {
  user: UserDTO | null;
  token: string | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserDTO>;
  register: (name: string, email: string, password: string) => Promise<UserDTO>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (name: string) => Promise<UserDTO>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('classquiz_access_token')
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('classquiz_access_token');
    localStorage.removeItem('classquiz_refresh_token');
    setToken(null);
    setUser(null);
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    const storedToken = localStorage.getItem('classquiz_access_token');
    if (!storedToken) {
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: UserDTO }>('/api/auth/me');
      // Only teacher portal sessions stay logged in; students join via PIN+PRN Fast Join
      if (data.user.role !== 'teacher') {
        clearSession();
      } else {
        setToken(localStorage.getItem('classquiz_access_token'));
        setUser(data.user);
      }
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('classquiz:unauthorized', onUnauthorized);
    return () => window.removeEventListener('classquiz:unauthorized', onUnauthorized);
  }, [clearSession]);

  const login = async (email: string, password: string): Promise<UserDTO> => {
    const data = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (data.user.role !== 'teacher') {
      throw new Error('Students do not need to log in. Use Join Quiz with your Room PIN & Roll No.');
    }

    localStorage.setItem('classquiz_access_token', data.tokens.accessToken);
    localStorage.setItem('classquiz_refresh_token', data.tokens.refreshToken);
    setToken(data.tokens.accessToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (
    name: string,
    email: string,
    password: string
  ): Promise<UserDTO> => {
    const data = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role: 'teacher' }),
    });

    localStorage.setItem('classquiz_access_token', data.tokens.accessToken);
    localStorage.setItem('classquiz_refresh_token', data.tokens.refreshToken);
    setToken(data.tokens.accessToken);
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
      clearSession();
      window.history.replaceState({}, '', '/');
    }
  };

  const refreshProfile = async () => {
    await fetchCurrentUser();
  };

  const updateProfile = async (name: string): Promise<UserDTO> => {
    const data = await apiRequest<{ message: string; user: UserDTO }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ name }),
    });
    setUser(data.user);
    return data.user;
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    await apiRequest<{ message: string }>('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  };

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
        updateProfile,
        changePassword,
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
