import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Writing } from "@shared/schema";
import CohortSection from "@/components/cohort-section";
import WritingSection from "@/components/writing-section";
import { LogOut } from "lucide-react";

export default function Dashboard() {
  const { user, logoutMutation } = useAuth();

  const { data: cohortWritings } = useQuery<Writing[]>({
    queryKey: ["/api/writings", { cohort: user?.cohortNumber }],
    enabled: !!user,
  });

  const { data: generalWritings } = useQuery<Writing[]>({
    queryKey: ["/api/writings", { cohort: null }],
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">Writers' Hub</h1>
            <p className="text-sm text-muted-foreground">Welcome, {user?.name}</p>
          </div>
          <div className="flex gap-2">
            {user?.isAdmin && (
              <Button variant="secondary" onClick={() => window.location.href = '/admin'}>
                <span className="h-4 w-4 mr-2">👑</span> 관리자 페이지
              </Button>
            )}
            <Button variant="outline" onClick={() => logoutMutation.mutate()} disabled={logoutMutation.isPending}>
              {logoutMutation.isPending ? "Logging out..." : <><LogOut className="h-4 w-4 mr-2" /> Logout</>}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="cohort">
          <TabsList className="w-full">
            <TabsTrigger value="cohort">Generation Section</TabsTrigger>
            <TabsTrigger value="general">General Section</TabsTrigger>
          </TabsList>

          <TabsContent value="cohort" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Generation {user?.cohortNumber} Writings</CardTitle>
              </CardHeader>
              <CardContent>
                <CohortSection writings={cohortWritings || []} cohortNumber={user?.cohortNumber || 0} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="general" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>General Writing Section</CardTitle>
              </CardHeader>
              <CardContent>
                <WritingSection writings={generalWritings || []} isGeneral />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}