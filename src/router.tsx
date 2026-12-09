import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";
import AuthCallbackSuccessPage from "@/pages/auth-callback-success-page";
import ChannelPage from "@/pages/channel-page";
import ChatPage from "@/pages/chat-page";
import DirectMessagePage from "@/pages/direct-message-page";
import LoginPage from "@/pages/login-page";
import NotFoundPage from "@/pages/not-found-page";

const MessagesPage = lazy(() => import("@/pages/messages-page"));
const ThoughtsPage = lazy(() => import("@/pages/thoughts-page"));
const ThoughtThreadPage = lazy(() => import("@/pages/thought-thread-page"));
const ConnectionsPage = lazy(() => import("@/pages/connections-page"));
const SettingsPage = lazy(() => import("@/pages/settings-page"));
const ProfilePage = lazy(() => import("@/pages/profile-page"));
const HomeVisitPage = lazy(() => import("@/pages/home-visit-page"));
const OnboardingPage = lazy(() => import("@/pages/onboarding-page"));
const YourDataPage = lazy(() => import("@/pages/your-data-page"));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<ChatPage />} />
        <Route path="/home" element={null} />
        <Route path="/home/:publicUserId" element={<HomeVisitPage />} />
        <Route path="/thoughts" element={<ThoughtsPage />} />
        <Route path="/thoughts/:id" element={<ThoughtThreadPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/messages/:conversationId" element={<MessagesPage />} />
        <Route path="/notifications" element={<Navigate to="/" replace state={{ openNotifications: true }} />} />
        <Route path="/channels/:slug" element={<ChannelPage />} />
        <Route path="/auth/callback/success" element={<AuthCallbackSuccessPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/your-data" element={<YourDataPage />} />
        <Route path="/privacy" element={<YourDataPage />} />
        <Route path="/terms" element={<YourDataPage />} />
        <Route path="/community-guidelines" element={<YourDataPage />} />
        <Route path="/cookies" element={<YourDataPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/:publicUserId" element={<ProfilePage />} />
        <Route path="/connections" element={<ConnectionsPage />} />
        <Route path="/connections/:conversationId" element={<DirectMessagePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
