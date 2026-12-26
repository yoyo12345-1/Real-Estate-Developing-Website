import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import type { AppUser, SiteSettingsMap } from '../types.ts';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  appUser: AppUser | null;
  loading: boolean;
  stats: { savedCount: number; inquiriesCount: number };
  settings: SiteSettingsMap;
  signIn: () => Promise<AppUser | null>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [stats, setStats] = useState({ savedCount: 0, inquiriesCount: 0 });
  const [settings, setSettings] = useState<SiteSettingsMap>({});
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/public/settings');
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings || {});
      }
    } catch {
      // Retain existing settings on transient failure
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setAppUser(null);
      setStats({ savedCount: 0, inquiriesCount: 0 });
      return;
    }
    try {
      const res = await authFetch('/api/me');
      if (res.ok) {
        const data = await res.json();
        setAppUser(data.user);
        setStats(data.stats || { savedCount: 0, inquiriesCount: 0 });
      } else {
        setAppUser(null);
      }
    } catch {
      setAppUser(null);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await refreshProfile();
      } else {
        setAppUser(null);
        setStats({ savedCount: 0, inquiriesCount: 0 });
      }
      setLoading(false);
    });
    return () => unsub();
  }, [refreshProfile, refreshSettings]);

  const signIn = useCallback(async () => {
    const cred = await signInWithGoogle();
    if (!cred.user) return null;
    const token = await cred.user.getIdToken();
    const res = await fetch('/api/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Unable to sign in with your account.');
    }
    const data = await res.json();
    setAppUser(data.user);
    setStats(data.stats || { savedCount: 0, inquiriesCount: 0 });
    return data.user as AppUser;
  }, []);

  const signOutUser = useCallback(async () => {
    await logOut();
    setAppUser(null);
    setStats({ savedCount: 0, inquiriesCount: 0 });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        loading,
        stats,
        settings,
        signIn,
        signOutUser,
        refreshProfile,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
