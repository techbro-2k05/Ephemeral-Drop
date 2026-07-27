import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Eye, Copy, Check, AlertTriangle, Clock, XCircle } from 'lucide-react';
import CountdownTimer from './CountdownTimer';
import { getDropStatus, revealDrop } from '../api/dropsClient';

export default function DropViewer() {
  const { id } = useParams();
  const [state, setState] = useState('loading');
  const [unlockAt, setUnlockAt] = useState(null);
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState(null);
  const [revealing, setRevealing] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const data = await getDropStatus(id);
      if (data.status === 'locked') {
        setUnlockAt(data.unlock_at);
        setState('locked');
      } else if (data.status === 'available') {
        setState('available');
      }
    } catch (err) {
      if (err.status === 404) {
        setState('expired');
      } else {
        setError(err.body?.error || err.message);
        setState('error');
      }
    }
  }, [id]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 15000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  async function handleReveal() {
    setRevealing(true);
    setError(null);
    try {
      const data = await revealDrop(id);
      setPayload(data.payload);
      setState('revealed');
    } catch (err) {
      if (err.status === 403) {
        setUnlockAt(err.body.unlock_at);
        setState('locked');
      } else if (err.status === 404) {
        setState('expired');
      } else {
        setError(err.body?.error || err.message);
      }
    } finally {
      setRevealing(false);
    }
  }

  async function copyPayload() {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (state === 'loading') {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-pulse text-gray-400">Loading drop status...</div>
      </div>
    );
  }

  if (state === 'expired') {
    return (
      <div className="text-center py-12 space-y-4">
        <XCircle className="w-12 h-12 text-gray-500 mx-auto" />
        <h2 className="text-xl font-semibold">Drop unavailable</h2>
        <p className="text-gray-400 max-w-md mx-auto">
          This drop no longer exists, has already been viewed, or has expired.
        </p>
        <Link to="/" className="inline-block text-accent hover:text-accent-hover text-sm mt-4">
          Create a new drop
        </Link>
      </div>
    );
  }

  if (state === 'locked') {
    return (
      <div className="text-center py-12 space-y-8">
        <Clock className="w-12 h-12 text-accent mx-auto" />
        <h2 className="text-xl font-semibold">Payload is locked</h2>
        <p className="text-gray-400 text-sm">
          This drop is time-gated. It will become available after the countdown.
        </p>
        <CountdownTimer unlockAt={unlockAt} onUnlock={fetchStatus} />
      </div>
    );
  }

  if (state === 'available') {
    return (
      <div className="text-center py-12 space-y-6">
        <Eye className="w-12 h-12 text-success mx-auto" />
        <h2 className="text-xl font-semibold">Payload ready</h2>
        <p className="text-gray-400 text-sm max-w-md mx-auto">
          This payload can only be read once. Clicking reveal will permanently destroy it
          from the server.
        </p>
        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger max-w-md mx-auto">
            {error}
          </div>
        )}
        <button
          onClick={handleReveal}
          disabled={revealing}
          className="rounded-lg bg-accent px-8 py-3 font-medium hover:bg-accent-hover disabled:opacity-50 transition-colors"
        >
          {revealing ? 'Revealing...' : 'Reveal Payload'}
        </button>
      </div>
    );
  }

  if (state === 'revealed') {
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
          <p className="text-sm text-warning/90">
            This payload has been permanently destroyed from the server. It cannot be retrieved
            again. Copy it now if you need to keep it.
          </p>
        </div>
        <div className="relative">
          <pre className="rounded-lg bg-surface-raised border border-surface-border p-4 font-mono text-sm whitespace-pre-wrap break-all overflow-x-auto max-h-96">
            {payload}
          </pre>
          <button
            onClick={copyPayload}
            className="absolute top-3 right-3 flex items-center gap-1.5 rounded-md bg-surface-border/80 px-3 py-1.5 text-xs hover:bg-surface-border transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="text-center py-12">
      <p className="text-danger">{error || 'Something went wrong.'}</p>
    </div>
  );
}
