import { useCallback, useEffect, useState } from 'react';
import type { PageId } from './types';
import { useScanHistory } from './hooks/useScanHistory';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { HistoryPage } from './pages/HistoryPage';
import { KnowledgePage } from './pages/KnowledgePage';
import { AboutPage } from './pages/AboutPage';

export default function App() {
  const [page, setPage] = useState<PageId>('home');
  const [pendingScanScroll, setPendingScanScroll] = useState(false);
  const { history, addScan, clearHistory } = useScanHistory();

  const navigate = useCallback((next: PageId) => {
    setPage(next);
    setPendingScanScroll(false);
    // 'instant' bypasses the global smooth scroll so page switches always start at the top.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const requestScan = useCallback(() => {
    setPage('home');
    setPendingScanScroll(true);
  }, []);

  useEffect(() => {
    if (!pendingScanScroll || page !== 'home') return;
    const timer = window.setTimeout(() => {
      // Reset inside the callback so it does not cancel this timer via the effect cleanup.
      setPendingScanScroll(false);
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document
        .getElementById('scanner')
        ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pendingScanScroll, page]);

  return (
    <Layout current={page} onNavigate={navigate} onScanRequest={requestScan}>
      {page === 'home' && <HomePage onScan={addScan} />}
      {page === 'history' && <HistoryPage history={history} onClear={clearHistory} onGoScan={requestScan} />}
      {page === 'knowledge' && <KnowledgePage />}
      {page === 'about' && <AboutPage />}
    </Layout>
  );
}
