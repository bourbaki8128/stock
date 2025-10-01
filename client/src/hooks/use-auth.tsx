import { createContext, ReactNode, useContext } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

// Add OAuth login specific fields to the type
type GoogleAuthInput = {
  googleId: string;
  googleEmail: string;
  name: string;
  accessToken: string;
  refreshToken?: string;
  username?: string;
  phoneNumber?: string;
  cohortNumber?: number;
};

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  logoutMutation: UseMutationResult<void, Error, void>;
  googleLoginMutation: UseMutationResult<SelectUser, Error, GoogleAuthInput>;
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | undefined, Error>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const googleLoginMutation = useMutation({
    mutationFn: async (userData: GoogleAuthInput) => {
      try {
        console.log('Attempting Google login with user data:', {
          ...userData,
          googleId: userData.googleId ? 'Present' : 'Missing',
          googleEmail: userData.googleEmail ? 'Present' : 'Missing',
          accessToken: userData.accessToken ? 'Present' : 'Missing'
        });
        const res = await apiRequest("POST", "/api/auth/google", userData);

        if (!res.ok) {
          const errorData = await res.json();
          console.error('Google login failed:', errorData);
          throw new Error(errorData.error || 'Failed to authenticate with Google');
        }

        return await res.json();
      } catch (error: any) {
        console.error('Google login error:', error);
        if (error.message?.includes('액세스가 거부되었습니다')) {
          throw new Error('Google Cloud Console에서 다음을 확인하세요:\n' +
                        '1. OAuth 동의 화면이 "외부"로 설정되어 있는지\n' +
                        '2. 테스트 사용자로 등록되어 있는지\n' +
                        '3. 앱이 테스트 모드인지');
        } else if (error.message?.includes('invalid_client')) {
          throw new Error('OAuth 설정 오류:\n' +
                        '1. 클라이언트 ID가 올바른지 확인하세요\n' +
                        '2. OAuth 동의 화면이 설정되어 있는지 확인하세요');
        }
        throw error;
      }
    },
    onSuccess: (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "Login successful",
        description: "Welcome to Writers' Hub!",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Google login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        logoutMutation,
        googleLoginMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}