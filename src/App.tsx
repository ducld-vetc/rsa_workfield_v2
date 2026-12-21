import React from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import DemoControls from './components/DemoControls';
import DeviceChrome from './components/DeviceChrome';
import { RoleGuard, RoleHomeRedirect } from './components/RoleGuard';
import { RoleRouteSync } from './components/RoleRouteSync';
import FilterSheet from './components/FilterSheet';
import AdvanceArrivalNotice from './components/AdvanceArrivalNotice';
import ConnectionNotice from './components/ConnectionNotice';
import { LocationPermissionGate } from './components/LocationModal';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdvanceDetailPage from './pages/AdvanceDetailPage';
import AdvanceProofPage from './pages/AdvanceProofPage';
import AdvanceListPage from './pages/AdvanceListPage';
import AccountLockedPage from './pages/AccountLockedPage';
import ActivityPage from './pages/ActivityPage';
import CreateRescueOrderPage from './pages/CreateRescueOrderPage';
import CameraPage from './pages/CameraPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import RescuePage from './pages/RescuePage';
import JobNavigationPage from './pages/JobNavigationPage';
import LoginPage from './pages/LoginPage';
import MapPage from './pages/MapPage';
import NewPasswordPage from './pages/NewPasswordPage';
import NotificationDetailPage from './pages/NotificationDetailPage';
import NotificationsPage from './pages/NotificationsPage';
import OrderDetailPage from './pages/OrderDetailPage';
import DispatchLogPage from './pages/DispatchLogPage';
import OtpPage from './pages/OtpPage';
import PaymentCollectPage from './pages/PaymentCollectPage';
import PaymentDonePage from './pages/PaymentDonePage';
import PaymentTxnSuccessPage from './pages/PaymentTxnSuccessPage';
import PaymentTxnPage from './pages/PaymentTxnPage';
import QuoteFormPage from './pages/QuoteFormPage';
import QuoteListPage from './pages/QuoteListPage';
import OnboardingPage from './pages/OnboardingPage';
import RegisterQuickServicePage from './pages/RegisterQuickServicePage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import StaffDetailPage from './pages/StaffDetailPage';
import StaffManagementPage from './pages/StaffManagementPage';
import VehicleDetailPage from './pages/VehicleDetailPage';
import VehicleFormPage from './pages/VehicleFormPage';
import VehicleListPage from './pages/VehicleListPage';
import WelcomePage from './pages/WelcomePage';
import { FilterState } from './types';
import { isOnboardingDone } from './utils/onboarding';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn } = useAuth();
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const SignInRedirect: React.FC<{
  onLogin: () => void;
}> = ({ onLogin }) => {
  const { driverRole } = useApp();
  const navigate = useNavigate();

  const handleLogin = () => {
    const needGuide = !isOnboardingDone();
    onLogin();
    const dest = needGuide
      ? '/onboarding'
      : driverRole === 'quote-only'
        ? '/quotes'
        : driverRole === 'admin'
          ? '/manage'
          : '/home';
    navigate(dest);
  };

  return <LoginPage onLogin={handleLogin} />;
};

const AppRoutes: React.FC = () => {
  const { isLoggedIn, login, logout } = useAuth();
  const {
    appliedFilter,
    setAppliedFilter,
    appliedQuoteFilter,
    setAppliedQuoteFilter,
    emptyFilter,
  } = useApp();
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [filterMode, setFilterMode] = React.useState<'rescue' | 'quote'>('rescue');
  const [filterDraft, setFilterDraft] = React.useState<FilterState>(emptyFilter);

  const handleLogin = () => {
    login();
  };

  return (
    <>
      <RoleRouteSync />
      <Routes>
        <Route
          path="/login"
          element={isLoggedIn ? <RoleHomeRedirect /> : <WelcomePage />}
        />
        <Route
          path="/sign-in"
          element={
            isLoggedIn ? (
              <RoleHomeRedirect />
            ) : (
              <SignInRedirect onLogin={handleLogin} />
            )
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/otp" element={<OtpPage />} />
        <Route path="/new-password" element={<NewPasswordPage />} />
        <Route path="/account-locked" element={<AccountLockedPage />} />
        <Route path="/register-quick-service" element={<RegisterQuickServicePage />} />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <RoleGuard allow={['quote-rescue', 'rescue-only']}>
                <RescuePage />
              </RoleGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quotes"
          element={
            <ProtectedRoute>
              <RoleGuard allow={['quote-rescue', 'quote-only', 'admin']}>
                <QuoteListPage
                  onOpenFilter={() => {
                    setFilterMode('quote');
                    setFilterDraft(appliedQuoteFilter);
                    setFilterOpen(true);
                  }}
                />
              </RoleGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quotes/:id"
          element={
            <ProtectedRoute>
              <RoleGuard allow={['quote-rescue', 'quote-only', 'admin']}>
                <QuoteFormPage />
              </RoleGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/manage"
          element={
            <ProtectedRoute>
              <RoleGuard allow={['quote-rescue', 'rescue-only', 'quote-only', 'admin']}>
                <ActivityPage
                  onOpenFilter={() => {
                    setFilterMode('rescue');
                    setFilterDraft(appliedFilter);
                    setFilterOpen(true);
                  }}
                />
              </RoleGuard>
            </ProtectedRoute>
          }
        />
        <Route
          path="/manage/new"
          element={
            <ProtectedRoute>
              <CreateRescueOrderPage />
            </ProtectedRoute>
          }
        />
        <Route path="/activity" element={<Navigate to="/manage" replace />} />
        <Route path="/orders/:id/dispatch" element={<ProtectedRoute><DispatchLogPage /></ProtectedRoute>} />
        <Route path="/orders/:id" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
        <Route path="/jobs/:id" element={<ProtectedRoute><JobNavigationPage /></ProtectedRoute>} />
        <Route path="/jobs/:id/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
        <Route path="/jobs/:id/camera" element={<ProtectedRoute><CameraPage /></ProtectedRoute>} />
        <Route path="/advances" element={<ProtectedRoute><AdvanceListPage /></ProtectedRoute>} />
        <Route path="/advances/:id/proof" element={<ProtectedRoute><AdvanceProofPage /></ProtectedRoute>} />
        <Route path="/advances/:id" element={<ProtectedRoute><AdvanceDetailPage /></ProtectedRoute>} />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage
                onLogout={() => {
                  logout();
                }}
              />
            </ProtectedRoute>
          }
        />
        <Route path="/settings/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route
          path="/settings/vehicles"
          element={
            <ProtectedRoute>
              <VehicleListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/vehicles/new"
          element={
            <ProtectedRoute>
              <VehicleFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/vehicles/:id/edit"
          element={
            <ProtectedRoute>
              <VehicleFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/vehicles/:id"
          element={
            <ProtectedRoute>
              <VehicleDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/staff"
          element={
            <ProtectedRoute>
              <StaffManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/staff/:id"
          element={
            <ProtectedRoute>
              <StaffDetailPage />
            </ProtectedRoute>
          }
        />
        <Route path="/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />
        <Route path="/notifications/:id" element={<ProtectedRoute><NotificationDetailPage /></ProtectedRoute>} />
        <Route path="/payments/:orderId" element={<ProtectedRoute><PaymentCollectPage /></ProtectedRoute>} />
        <Route path="/payments/:orderId/txn/:txnId" element={<ProtectedRoute><PaymentTxnPage /></ProtectedRoute>} />
        <Route path="/payments/:orderId/txn/:txnId/success" element={<ProtectedRoute><PaymentTxnSuccessPage /></ProtectedRoute>} />
        <Route path="/payments/:orderId/done" element={<ProtectedRoute><PaymentDonePage /></ProtectedRoute>} />
        <Route path="/" element={<ProtectedRoute><RoleHomeRedirect /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to={isLoggedIn ? '/' : '/login'} replace />} />
      </Routes>

      <FilterSheet
        open={filterOpen}
        mode={filterMode}
        value={filterDraft}
        onChange={setFilterDraft}
        onClose={() => setFilterOpen(false)}
        onApply={() => {
          if (filterMode === 'quote') setAppliedQuoteFilter(filterDraft);
          else setAppliedFilter(filterDraft);
          setFilterOpen(false);
        }}
        onClear={() => setFilterDraft(emptyFilter)}
      />

      <LocationPermissionGate />
    </>
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <AppProvider>
      <div className="dm-preview-frame">
        <DemoControls />
        <div className="dm-iphone-frame">
          <div className="dm-device dm-device--chrome">
            <DeviceChrome />
            <div className="dm-device__app">
              <AppRoutes />
              <AdvanceArrivalNotice />
              <ConnectionNotice />
            </div>
          </div>
        </div>
        <p className="dm-preview-hint">
          Preview — VETC Cứu hộ · Báo giá · Quản lý đơn · Dữ liệu mẫu
        </p>
      </div>
    </AppProvider>
  </AuthProvider>
);

export default App;
