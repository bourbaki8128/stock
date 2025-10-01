import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/hooks/use-auth";
import { insertUserSchema } from "@shared/schema";
import { useLocation } from "wouter";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useGoogleLogin } from '@react-oauth/google';
import { SiGoogle } from 'react-icons/si';
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function AuthPage() {
  const { user, googleLoginMutation } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showAdditionalInfo, setShowAdditionalInfo] = useState(false);
  const [googleUserInfo, setGoogleUserInfo] = useState<{ 
    googleId: string; 
    googleEmail: string; 
    name: string; 
    accessToken: string;
    refreshToken?: string;
  }>();

  const additionalInfoForm = useForm({
    resolver: zodResolver(insertUserSchema.pick({ phoneNumber: true, cohortNumber: true })),
    defaultValues: {
      phoneNumber: "",
      cohortNumber: 1
    }
  });

  const googleLogin = useGoogleLogin({
    onSuccess: async (response) => {
      try {
        console.log('Google OAuth success, getting user info...');
        // Get user info from Google
        const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { 
            Authorization: `Bearer ${response.access_token}`,
            Accept: 'application/json'
          }
        });

        if (!userInfoResponse.ok) {
          throw new Error('Failed to get user info from Google');
        }

        const userInfo = await userInfoResponse.json();
        console.log('Got user info:', { email: userInfo.email ? 'Present' : 'Missing', name: userInfo.name ? 'Present' : 'Missing' });

        // Store user info
        const googleUserData = {
          googleId: userInfo.sub,
          googleEmail: userInfo.email,
          name: userInfo.name,
          accessToken: response.access_token,
          username: userInfo.email.split('@')[0]
        };
        
        // Try to log in first to see if the user already exists
        try {
          console.log('Attempting Google login with basic user data...');
          // 먼저 기본 사용자 데이터로 로그인 시도
          await googleLoginMutation.mutateAsync(googleUserData);
          // 여기에 도달하면 로그인 성공 (기존 사용자)
        } catch (error: any) {
          // 이 경우가 새 사용자이거나 다른 오류인 경우
          console.log('Initial login failed:', error);
          console.log('Error response:', error.response);
          
          // 여기서는 새 사용자인 경우 코드가 400이고 에러 메시지가 특정 내용인지 확인
          if (error.response?.status === 400 ||
              error.response?.data?.error === 'new_user_additional_info_required') {
            // 새 사용자이므로 항상 추가 정보를 요청
            console.log('New user detected, requesting additional info');
            setGoogleUserInfo(googleUserData);
            setShowAdditionalInfo(true);
          } else {
            // 다른 오류는 토스트로 표시
            toast({
              title: "로그인 오류",
              description: error.message || "로그인 중 오류가 발생했습니다.",
              variant: "destructive",
            });
          }
        }
      } catch (error: any) {
        console.error('Failed to get Google user info:', error);
        toast({
          title: "Google 로그인 오류",
          description: error.message || "사용자 정보를 가져오는데 실패했습니다.",
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      console.error('Google login error:', error);
      if (error.message?.includes('popup_closed_by_user')) {
        toast({
          title: "로그인 취소됨",
          description: "Google 로그인이 취소되었습니다. 다시 시도해주세요.",
          variant: "destructive",
        });
      } else if (error.message?.includes('access_denied')) {
        toast({
          title: "Google 로그인 오류",
          description: "Google Cloud Console에서 다음을 확인해주세요:\n" +
                      "1. OAuth 동의 화면이 '외부'로 설정되어 있는지\n" +
                      "2. 테스트 사용자로 등록되어 있는지\n" +
                      "3. 앱이 테스트 모드인지",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Google 로그인 오류",
          description: error.message || "알 수 없는 오류가 발생했습니다.",
          variant: "destructive",
        });
      }
    },
    flow: 'implicit',
    scope: 'email profile'
  });

  const handleAdditionalInfoSubmit = async (data: { phoneNumber: string; cohortNumber: number }) => {
    if (!googleUserInfo) return;

    try {
      await googleLoginMutation.mutateAsync({
        ...googleUserInfo,
        ...data,
        username: googleUserInfo.googleEmail.split('@')[0]
      });
    } catch (error: any) {
      console.error('Failed to complete registration:', error);
      toast({
        title: "등록 실패",
        description: error.message || "등록 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // Redirect if already logged in
  if (user) {
    if (!user.isApproved) {
      setLocation("/pending-approval");
    } else {
      setLocation(user.isAdmin ? "/admin" : "/");
    }
    return null;
  }

  return (
    <div className="min-h-screen flex">
      <div className="flex-1 p-8 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Writers' Hub에 오신 것을 환영합니다</CardTitle>
            <CardDescription>
              Google 계정으로 로그인하여 작가 커뮤니티에 참여하세요
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full mb-6" 
              variant="outline"
              onClick={() => googleLogin()}
              disabled={googleLoginMutation.isPending}
            >
              {googleLoginMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <SiGoogle className="mr-2 h-4 w-4" />
              )}
              Google로 계속하기
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showAdditionalInfo} onOpenChange={setShowAdditionalInfo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>필수 정보 입력</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-4">
            Writers' Hub에 처음 가입하시는군요! 서비스 이용을 위해 아래 정보를 입력해주세요.
          </p>
          <Form {...additionalInfoForm}>
            <form onSubmit={additionalInfoForm.handleSubmit(handleAdditionalInfoSubmit)} className="space-y-4">
              <FormField
                control={additionalInfoForm.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>전화번호 (필수)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="01012345678" />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">작성자 연락처로 사용됩니다</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={additionalInfoForm.control}
                name="cohortNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>기수 (필수)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        {...field}
                        onChange={e => {
                          const value = parseInt(e.target.value);
                          field.onChange(value < 1 ? 1 : value);
                        }}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">소속된 작가 기수를 입력해주세요</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full">
                {googleLoginMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                가입 완료
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <div className="hidden lg:block flex-1 bg-gradient-to-br from-primary/10 to-primary/30 p-8">
        <div className="h-full flex flex-col justify-center max-w-lg mx-auto">
          <h1 className="text-4xl font-bold mb-6 bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            Writers' Hub
          </h1>
          <p className="text-lg text-muted-foreground mb-8">
            편안한 작가 커뮤니티에 오신 것을 환영합니다. 당신의 기수에 속한 작가들과 함께 글쓰기의 여정을 시작하세요.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-card">
              <h3 className="font-semibold mb-2">기수별 학습</h3>
              <p className="text-sm text-muted-foreground">같은 기수의 작가들과 함께 성장하세요</p>
            </div>
            <div className="p-4 rounded-lg bg-card">
              <h3 className="font-semibold mb-2">월간 챌린지</h3>
              <p className="text-sm text-muted-foreground">매월 주제별 글쓰기 챌린지에 참여하세요</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}