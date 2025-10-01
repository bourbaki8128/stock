import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, useLocation } from "wouter";
import { queryClient } from "@/lib/queryClient";
import { User } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, UserCheck, UserX, ShieldCheck, ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("pending");
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Redirect if not admin
  if (!user?.isAdmin) {
    return <Redirect to="/" />;
  }

  // Get pending users
  const { data: pendingUsers, isLoading: isPendingLoading } = useQuery<User[]>({
    queryKey: ["/api/admin/pending-users"],
    enabled: activeTab === "pending"
  });

  // Get all approved users
  const { data: approvedUsers, isLoading: isApprovedLoading } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
    enabled: activeTab === "approved"
  });

  // Approve user mutation
  const approveUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await fetch(`/api/admin/approve-user/${userId}`, {
        method: "POST",
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to approve user");
      }
      
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "사용자 승인 완료",
        description: "사용자가 승인되었습니다.",
        variant: "default"
      });
      
      // Invalidate both queries to refresh lists
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error: Error) => {
      toast({
        title: "승인 실패",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Revoke user mutation
  const revokeUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await fetch(`/api/admin/revoke-user/${userId}`, {
        method: "POST",
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to revoke user");
      }
      
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "사용자 접근 취소 완료",
        description: "사용자의 접근이 취소되었습니다.",
        variant: "default"
      });
      
      // Invalidate both queries to refresh lists
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error: Error) => {
      toast({
        title: "취소 실패",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Handle approve user
  const handleApproveUser = (userId: number) => {
    if (confirm("정말로 이 사용자를 승인하시겠습니까?")) {
      approveUserMutation.mutate(userId);
    }
  };

  // Handle revoke user
  const handleRevokeUser = (userId: number) => {
    if (confirm("정말로 이 사용자의 접근을 취소하시겠습니까?")) {
      revokeUserMutation.mutate(userId);
    }
  };

  // Render user card
  const renderUserCard = (user: User, isPending: boolean) => (
    <Card key={user.id} className="mb-4">
      <CardHeader className="pb-2">
        <div className="flex justify-between">
          <CardTitle className="text-xl">{user.name}</CardTitle>
          <div className="flex gap-2">
            {user.isAdmin && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" /> 관리자
              </Badge>
            )}
            <Badge>{user.cohortNumber}기</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2">
          <div className="text-sm text-muted-foreground">
            <span className="font-semibold">이메일:</span> {user.googleEmail}
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-semibold">전화번호:</span> {user.phoneNumber}
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-semibold">Google ID:</span> {user.googleId}
          </div>
          <div className="flex justify-end gap-2 mt-2">
            {isPending ? (
              <Button 
                variant="default" 
                onClick={() => handleApproveUser(user.id)}
                disabled={approveUserMutation.isPending}
                className="flex items-center gap-1"
              >
                {approveUserMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                승인하기
              </Button>
            ) : (
              <Button 
                variant="destructive" 
                onClick={() => handleRevokeUser(user.id)}
                disabled={revokeUserMutation.isPending}
                className="flex items-center gap-1"
              >
                {revokeUserMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserX className="h-4 w-4" />
                )}
                접근 취소
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">관리자 대시보드</h1>
        <Button 
          variant="outline" 
          className="flex items-center gap-1" 
          onClick={() => setLocation("/")}
        >
          <ArrowLeft className="h-4 w-4" />
          일반 화면으로
        </Button>
      </div>
      
      <Tabs defaultValue="pending" value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="pending">승인 대기 중</TabsTrigger>
          <TabsTrigger value="approved">승인된 사용자</TabsTrigger>
        </TabsList>
        
        <TabsContent value="pending">
          <h2 className="text-xl font-semibold mb-4">승인 대기 중인 사용자</h2>
          
          {isPendingLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : pendingUsers && pendingUsers.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {pendingUsers.map(user => renderUserCard(user, true))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground p-8">
              승인 대기 중인 사용자가 없습니다.
            </p>
          )}
        </TabsContent>
        
        <TabsContent value="approved">
          <h2 className="text-xl font-semibold mb-4">승인된 사용자</h2>
          
          {isApprovedLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : approvedUsers && approvedUsers.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {approvedUsers.map(user => renderUserCard(user, false))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground p-8">
              승인된 사용자가 없습니다.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}