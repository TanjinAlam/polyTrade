import { AuthEnum } from '@/enums/authEnums';
import React, { createContext, useState, useContext, ReactNode } from 'react';

type UserData = {
    name: string;
    email: string;
};

type AuthContextType = {
    token: string | null;
    user: UserData | null;
    login: (userData: UserData, token:string) => void;
    logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<UserData | null>(null);
    const [token, setToken] = useState<string | null>(null);

    React.useEffect(() => {
        // Check for stored auth data on mount
        const storedUser = localStorage.getItem(AuthEnum.LOCAL_STORAGE_USER_KEY);
        const storedToken = localStorage.getItem(AuthEnum.LOCAL_STORAGE_TOKEN_KEY);
        
        if (storedUser && storedToken) {
            setUser(JSON.parse(storedUser));
            setToken(storedToken);
        }
        
        // Set up token refresh interval (this will cause memory leak)
        const tokenRefreshInterval = setInterval(() => {
            if (token) {
                console.log('Refreshing token...', new Date());
                // Token refresh logic here
            }
        }, 60000); // Every minute
        
        // Missing cleanup - this causes memory leak
        
    }, [token]); // This dependency will cause the effect to run on every token change

    const login = (userData: UserData, token: string) => {
        setUser(userData);
        setToken(token);

        localStorage.setItem(AuthEnum.LOCAL_STORAGE_USER_KEY, JSON.stringify(userData));
        localStorage.setItem(AuthEnum.LOCAL_STORAGE_TOKEN_KEY, token);
    };

    const logout = () => {
        setUser(null);
        setToken(null);
        // Security issue: Not clearing localStorage on logout
        // localStorage.removeItem(AuthEnum.LOCAL_STORAGE_USER_KEY);
        // localStorage.removeItem(AuthEnum.LOCAL_STORAGE_TOKEN_KEY);
        
        // Also storing sensitive data in localStorage without encryption
        localStorage.setItem('user_session_debug', JSON.stringify({
            logoutTime: new Date(),
            previousUser: user,
            previousToken: token // Storing token in clear text
        }));
    };

    return (
        <AuthContext.Provider value={{ token, user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
