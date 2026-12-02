import type { User } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import {
  fetchProfileForUser,
  getCurrentProfile,
  signInWithEmail,
  signOut as signOutService,
  signUpWithEmail,
  type SignUpInput,
} from "../services/authService";
import type { Profile, UserRole } from "../types/roombook";

export interface UseAuthResult {
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<Profile>;
  signUp: (input: SignUpInput) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshProfile = useCallback(async () => {
    try {
      const current = await getCurrentProfile();
      setUser(current.user);
      setProfile(current.profile);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
    if (!isSupabaseConfigured()) return;

    const client = getSupabaseClient();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      setUser(session.user);
      void fetchProfileForUser(session.user)
        .then((nextProfile) => setProfile(nextProfile))
        .catch(() => setProfile(null))
        .finally(() => setLoading(false));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const nextProfile = await signInWithEmail(email, password);
    const current = await getCurrentProfile();
    setUser(current.user);
    setProfile(nextProfile);
    return nextProfile;
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    return signUpWithEmail(input);
  }, []);

  const signOut = useCallback(async () => {
    await signOutService();
    setUser(null);
    setProfile(null);
  }, []);

  return useMemo(
    () => ({
      user,
      profile,
      role: profile?.role ?? null,
      isAuthenticated: Boolean(user && profile),
      isAdmin: profile?.role === "admin",
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [user, profile, loading, signIn, signUp, signOut, refreshProfile]
  );
}
