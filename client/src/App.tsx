import { Route, Switch } from "wouter";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "./lib/protected-route";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import Dashboard from "@/pages/dashboard";
import AdminDashboard from "@/pages/admin-dashboard";
import PendingApproval from "@/pages/pending-approval";
import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { GoogleOAuthProvider } from '@react-oauth/google';

function Router() {
  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <Route path="/pending-approval" component={PendingApproval} />
      <ProtectedRoute path="/" component={Dashboard} />
      <ProtectedRoute path="/admin" component={AdminDashboard} adminOnly={true} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // Make sure we're using the auth-specific client ID
  const clientId = import.meta.env.VITE_GOOGLE_AUTH_CLIENT_ID;
  if (!clientId) {
    console.error('Missing Google Auth Client ID');
    return null;
  }

  console.log('Initializing Google OAuth with client ID:', clientId ? 'Present' : 'Missing');

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Router />
          <Toaster />
        </AuthProvider>
      </QueryClientProvider>
    </GoogleOAuthProvider>
  );
}

export default App;