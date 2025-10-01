import { useAuth } from "@/hooks/use-auth";
import { Redirect, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LogOut, Home } from "lucide-react";

export default function PendingApproval() {
  const { user, logoutMutation } = useAuth();
  const [, setLocation] = useLocation();

  // If the user is approved, redirect to dashboard
  if (user?.isApproved) {
    return <Redirect to="/" />;
  }

  // If not authenticated, redirect to login
  if (!user) {
    return <Redirect to="/auth" />;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">승인 대기 중</CardTitle>
          <CardDescription>
            귀하의 계정은 현재 관리자 승인을 기다리고 있습니다
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-1 text-center">
            <p className="text-sm">
              관리자가 귀하의 계정을 검토하고 승인할 때까지 기다려 주세요.
              승인이 완료되면 모든 기능을 사용하실 수 있습니다.
            </p>
            <p className="text-sm text-muted-foreground mt-4">
              계정 정보: {user.name} ({user.googleEmail})
            </p>
          </div>
          
          <div className="flex gap-2">
            <Button 
              variant="default" 
              className="flex-1" 
              onClick={() => setLocation("/")}
            >
              <Home className="h-4 w-4 mr-2" /> 메인으로
            </Button>
            <Button 
              variant="outline" 
              className="flex-1" 
              onClick={() => logoutMutation.mutate()} 
              disabled={logoutMutation.isPending}
            >
              {logoutMutation.isPending ? "로그아웃 중..." : <><LogOut className="h-4 w-4 mr-2" /> 로그아웃</>}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}