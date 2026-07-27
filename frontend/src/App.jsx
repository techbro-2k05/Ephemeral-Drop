import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import CreateDropForm from './components/CreateDropForm';
import DropViewer from './components/DropViewer';

function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-surface-border">
        <div className="max-w-2xl mx-auto px-4 py-5 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <Shield className="w-7 h-7 text-accent group-hover:text-accent-hover transition-colors" />
            <span className="text-lg font-semibold tracking-tight">Ephemeral Drop</span>
          </Link>
          <span className="text-xs text-gray-500 hidden sm:block">One read. Then gone.</span>
        </div>
      </header>
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-10">{children}</main>
      <footer className="border-t border-surface-border py-6 text-center text-xs text-gray-600">
        Payloads are stored in memory only and self-destruct after one read or TTL expiry.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route
            path="/"
            element={
              <div>
                <div className="mb-8">
                  <h1 className="text-2xl font-bold mb-2">Share a secret, once</h1>
                  <p className="text-gray-400 text-sm">
                    Create a time-gated, single-read payload. After one view or TTL expiry, it is
                    permanently destroyed.
                  </p>
                </div>
                <CreateDropForm />
              </div>
            }
          />
          <Route path="/:id" element={<DropViewer />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
