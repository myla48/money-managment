import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { AccountsPage } from './pages/AccountsPage.jsx';
import { AddTransactionPage } from './pages/AddTransactionPage.jsx';
import { BanksPage } from './pages/BanksPage.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { IncomePage } from './pages/IncomePage.jsx';
import { LoansPage } from './pages/LoansPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MonthlySpendingPage } from './pages/MonthlySpendingPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { SavingsPage } from './pages/SavingsPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { SetupAccountsPage } from './pages/SetupAccountsPage.jsx';
import { TodaySpendingPage } from './pages/TodaySpendingPage.jsx';
import { TransactionsPage } from './pages/TransactionsPage.jsx';
import { VerifyResetCodePage } from './pages/VerifyResetCodePage.jsx';

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-forest-page">
        <div className="auth-forest-overlay" aria-hidden="true" />
        <div className="auth-glass-card">
          <p className="card-description">Loading…</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function ProtectedPage({ children }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/verify-reset-code"
        element={
          <PublicOnlyRoute>
            <VerifyResetCodePage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/" element={<ProtectedPage><HomePage /></ProtectedPage>} />
      <Route path="/add-transaction" element={<ProtectedPage><AddTransactionPage /></ProtectedPage>} />
      <Route path="/today" element={<ProtectedPage><TodaySpendingPage /></ProtectedPage>} />
      <Route path="/monthly" element={<ProtectedPage><MonthlySpendingPage /></ProtectedPage>} />
      <Route path="/income" element={<ProtectedPage><IncomePage /></ProtectedPage>} />
      <Route path="/accounts" element={<ProtectedPage><AccountsPage /></ProtectedPage>} />
      <Route path="/banks" element={<ProtectedPage><BanksPage /></ProtectedPage>} />
      <Route path="/setup" element={<ProtectedPage><SetupAccountsPage /></ProtectedPage>} />
      <Route path="/savings" element={<ProtectedPage><SavingsPage /></ProtectedPage>} />
      <Route path="/loans" element={<ProtectedPage><LoansPage /></ProtectedPage>} />
      <Route path="/reports" element={<ProtectedPage><ReportsPage /></ProtectedPage>} />
      <Route path="/settings" element={<ProtectedPage><SettingsPage /></ProtectedPage>} />
      <Route path="/transactions" element={<ProtectedPage><TransactionsPage /></ProtectedPage>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
