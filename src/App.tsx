import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './auth';
import { Layout, TabKey } from './components/Layout';
import Login from './pages/Login';
import BillsPage from './pages/BillsPage';
import ExpensesPage from './pages/ExpensesPage';
import Dashboard from './pages/Dashboard';
import { api, hasApi, AUTH_EVENT } from './lib/api';
import { StoredBill, StoredExpense } from './lib/types';
import { countDrafts } from './lib/drafts';
import { Toast } from './components/ui';
import { uploadAllDrafts } from './lib/drafts';

function Shell() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabKey>('bills');
  const [bills, setBills] = useState<StoredBill[]>([]);
  const [expenses, setExpenses] = useState<StoredExpense[]>([]);
  const [loadingBills, setLoadingBills] = useState(true);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [errorBills, setErrorBills] = useState<string | null>(null);
  const [errorExpenses, setErrorExpenses] = useState<string | null>(null);
  const [draftCount, setDraftCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [draftsVersion, setDraftsVersion] = useState(0);
  const [toast, setToast] = useState<{ msg: string; kind: 'success' | 'error' } | null>(null);

  const refreshBills = useCallback(async () => {
    if (!user) return;
    setLoadingBills(true);
    setErrorBills(null);
    try {
      const res = await api.listBills();
      setBills(res?.bills || []);
    } catch (err) {
      setErrorBills(err instanceof Error ? err.message : 'Could not load bills.');
      setBills([]);
    } finally {
      setLoadingBills(false);
    }
  }, [user]);

  const refreshExpenses = useCallback(async () => {
    if (!user) return;
    setLoadingExpenses(true);
    setErrorExpenses(null);
    try {
      const res = await api.listExpenses();
      setExpenses(res?.expenses || []);
    } catch (err) {
      setErrorExpenses(err instanceof Error ? err.message : 'Could not load expenses.');
      setExpenses([]);
    } finally {
      setLoadingExpenses(false);
    }
  }, [user]);

  const refreshDraftCount = useCallback(() => {
    setDraftCount(countDrafts());
    setDraftsVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshBills();
    refreshExpenses();
    refreshDraftCount();
  }, [user, refreshBills, refreshExpenses, refreshDraftCount]);

  useEffect(() => {
    function onAuthError() {
      setToast({ msg: 'Your session ended. Please sign in again.', kind: 'error' });
      setTimeout(() => setToast(null), 3000);
    }
    window.addEventListener(AUTH_EVENT, onAuthError);
    return () => window.removeEventListener(AUTH_EVENT, onAuthError);
  }, []);

  async function uploadDrafts() {
    setSyncing(true);
    try {
      const res = await uploadAllDrafts(setSyncMsg);
      setToast({
        msg: `${res.ok} uploaded${res.failed.length ? `, ${res.failed.length} failed` : ''}.`,
        kind: res.failed.length ? 'error' : 'success',
      });
      setTimeout(() => setToast(null), 3000);
      await Promise.all([refreshBills(), refreshExpenses()]);
    } catch {
      setToast({ msg: 'Upload stopped. Please try again.', kind: 'error' });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setSyncing(false);
      setSyncMsg('');
      setDraftCount(countDrafts());
      setDraftsVersion((v) => v + 1);
    }
  }

  if (!user) return <Login />;

  return (
    <Layout tab={tab} onTab={setTab}>
      {toast && <Toast message={toast.msg} kind={toast.kind} />}

      {!hasApi() && (
        <div className="card mb-4 border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-800">
          This app is not connected to its data source yet. Add the Apps Script web-app URL in the
          environment settings, then reload the page.
        </div>
      )}


      {tab === 'bills' && (
        <BillsPage
          bills={bills}
          loading={loadingBills}
          error={errorBills}
          onRefresh={refreshBills}
          onDraftSaved={refreshDraftCount}
          draftsVersion={draftsVersion}
        />
      )}
      {tab === 'expenses' && (
        <ExpensesPage
          expenses={expenses}
          loading={loadingExpenses}
          error={errorExpenses}
          onRefresh={refreshExpenses}
          onDraftSaved={refreshDraftCount}
          draftsVersion={draftsVersion}
          syncing={syncing}
          onUploadDrafts={uploadDrafts}
        />
      )}
      {tab === 'dashboard' && <Dashboard bills={bills} expenses={expenses} />}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
