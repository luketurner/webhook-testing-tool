import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Routes, Route, HashRouter } from "react-router";
import { CreateHandlerPage } from "./pages/create-handler-page";
import { CreateRequestPage } from "./pages/create-request-page";
import { EditHandlerPage } from "./pages/edit-handler-page";
import { HomePage } from "./pages/home-page";
import { RequestPage } from "./pages/request-page";
import { SharedRequestPage } from "./pages/shared-request-page";
import { TcpConnectionPage } from "./pages/tcp-connection-page";
import { EmailPage } from "./pages/email-page";
import { FilesPage } from "./pages/files-page";
import { TcpHandlerPage } from "./pages/tcp-handler-page";
import { EmailsIndexPage } from "./pages/section-index/emails-index-page";
import { HandlersIndexPage } from "./pages/section-index/handlers-index-page";
import { RequestsIndexPage } from "./pages/section-index/requests-index-page";
import { TcpConnectionsIndexPage } from "./pages/section-index/tcp-connections-index-page";
import { UserManagementPage } from "@/user-management/page";
import { DesignSystemProvider } from "@/design-system";
import { DashboardLayout } from "./layout/dashboard-layout";
import { SSEProvider } from "@/components/sse-provider";
import { SessionProvider } from "@/auth/session-provider";
import { LoginForm } from "@/auth/login-form";
import { OAuthConsentPage } from "@/auth/oauth-consent-page";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DesignSystemProvider>
        <HashRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/shared/:sharedId" element={<SharedRequestPage />} />

            {/* OAuth consent page: requires a session (the LoginForm fallback
              doubles as the OAuth login step) but renders without the
              dashboard layout chrome */}
            <Route
              path="/oauth/consent"
              element={
                <SessionProvider fallback={<LoginForm />}>
                  <OAuthConsentPage />
                </SessionProvider>
              }
            />

            {/* Authenticated routes */}
            <Route
              path="/*"
              element={
                <SessionProvider fallback={<LoginForm />}>
                  <SSEProvider>
                    <DashboardLayout>
                      <Routes>
                        <Route index element={<HomePage />} />
                        <Route
                          path="/requests"
                          element={<RequestsIndexPage />}
                        />
                        <Route
                          path="/requests/new"
                          element={<CreateRequestPage />}
                        />
                        <Route path="/requests/:id" element={<RequestPage />} />
                        <Route
                          path="/handlers"
                          element={<HandlersIndexPage />}
                        />
                        <Route
                          path="/handlers/new"
                          element={<CreateHandlerPage />}
                        />
                        <Route
                          path="/handlers/:id"
                          element={<EditHandlerPage />}
                        />
                        <Route
                          path="/tcp-connections"
                          element={<TcpConnectionsIndexPage />}
                        />
                        <Route
                          path="/tcp-connections/:id"
                          element={<TcpConnectionPage />}
                        />
                        <Route path="/emails" element={<EmailsIndexPage />} />
                        <Route path="/emails/:id" element={<EmailPage />} />
                        <Route path="/files" element={<FilesPage />} />
                        <Route
                          path="/tcp-handler"
                          element={<TcpHandlerPage />}
                        />
                        <Route
                          path="/user-management"
                          element={<UserManagementPage />}
                        />
                      </Routes>
                    </DashboardLayout>
                  </SSEProvider>
                </SessionProvider>
              }
            />
          </Routes>
        </HashRouter>
      </DesignSystemProvider>
    </QueryClientProvider>
  );
}
