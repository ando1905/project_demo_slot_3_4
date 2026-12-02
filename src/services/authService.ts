import type { User } from "@supabase/supabase-js";
import { mapRpcError, RoomBookApiError } from "../lib/errors";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import type { Profile } from "../types/roombook";

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
}

export async function signUpWithEmail(
  input: SignUpInput
): Promise<{ needsEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  const redirectUrl = `${window.location.origin}/auth/callback`;
  const { data, error } = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: redirectUrl,
      data: {
        full_name: input.fullName.trim(),
      },
    },
  });

  if (error) {
    throw new RoomBookApiError(mapRpcError(error));
  }

  return {
    needsEmailConfirmation: !data.session,
  };
}

export async function fetchProfileForUser(user: User): Promise<Profile> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("profiles")
    .select("id, full_name, role, created_at")
    .eq("id", user.id)
    .single();

  if (error || !data) {
    throw new RoomBookApiError(
      mapRpcError(
        error ?? {
          code: "P0002",
          message: "Không tìm thấy hồ sơ người dùng. Vui lòng thử lại.",
        }
      )
    );
  }

  return data as Profile;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<Profile> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    throw new RoomBookApiError(mapRpcError(error));
  }

  return fetchProfileForUser(data.user);
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const client = getSupabaseClient();
  const { error } = await client.auth.signOut();
  if (error) {
    throw new RoomBookApiError(mapRpcError(error));
  }
}

export async function getCurrentProfile(): Promise<{
  user: User | null;
  profile: Profile | null;
}> {
  if (!isSupabaseConfigured()) {
    return { user: null, profile: null };
  }
  const client = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await client.auth.getSession();

  if (error || !session?.user) {
    return { user: null, profile: null };
  }

  const profile = await fetchProfileForUser(session.user);
  return { user: session.user, profile };
}

export async function handleAuthCallbackUrl(
  rawUrl: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  try {
    const parsed = new URL(rawUrl);
    const searchError =
      parsed.searchParams.get("error_description") ||
      parsed.searchParams.get("error");
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    const hashError =
      hashParams.get("error_description") || hashParams.get("error");

    if (searchError || hashError) {
      return {
        ok: false,
        errorMessage:
          "Liên kết xác nhận email đã hết hạn hoặc không hợp lệ. Vui lòng đăng ký lại hoặc yêu cầu gửi lại email xác nhận.",
      };
    }

    const client = getSupabaseClient();
    const code = parsed.searchParams.get("code");
    if (code) {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (error) {
        return {
          ok: false,
          errorMessage:
            "Không thể xác nhận phiên đăng nhập. Liên kết có thể đã được sử dụng hoặc hết hạn.",
        };
      }
      return { ok: true };
    }

    const tokenHash = parsed.searchParams.get("token_hash");
    const type = parsed.searchParams.get("type");
    if (tokenHash && type) {
      const { error } = await client.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as "signup" | "email",
      });
      if (error) {
        return {
          ok: false,
          errorMessage:
            "Mã xác nhận email không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
        };
      }
      return { ok: true };
    }

    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    if (accessToken && refreshToken) {
      const { error } = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) {
        return {
          ok: false,
          errorMessage:
            "Phiên xác nhận email không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
        };
      }
      return { ok: true };
    }

    return {
      ok: false,
      errorMessage:
        "Thiếu mã xác nhận trong đường dẫn callback. Vui lòng mở trực tiếp liên kết từ email xác nhận.",
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage: mapRpcError(err).message,
    };
  }
}
