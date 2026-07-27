import { useState } from 'react';
import { Copy, Check, Link2 } from 'lucide-react';
import { createDrop } from '../api/dropsClient';

const DELAY_OPTIONS = [
  { value: 0, label: 'Immediately' },
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 60, label: '1 hour' },
  { value: 180, label: '3 hours' },
];

const TTL_OPTIONS = [
  { value: 1, label: '1 hour' },
  { value: 6, label: '6 hours' },
  { value: 12, label: '12 hours' },
  { value: 24, label: '24 hours' },
];

const MAX_BYTES = 102400;

export default function CreateDropForm() {
  const [payload, setPayload] = useState('');
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [ttlHours, setTtlHours] = useState(24);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [shareUrl, setShareUrl] = useState(null);
  const [copied, setCopied] = useState(false);

  const byteCount = new TextEncoder().encode(payload).length;
  const overLimit = byteCount > MAX_BYTES;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await createDrop(payload, delayMinutes, ttlHours);
      const url = `${window.location.origin}/${result.id}`;
      setShareUrl(url);
      setPayload('');
    } catch (err) {
      setError(err.body?.error || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function copyUrl() {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (shareUrl) {
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-success/30 bg-success/10 p-6">
          <div className="flex items-center gap-2 text-success mb-3">
            <Link2 className="w-5 h-5" />
            <h2 className="font-semibold">Drop created successfully</h2>
          </div>
          <p className="text-sm text-gray-400 mb-4">
            Share this link with your recipient. The payload can only be read once.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 rounded-md bg-surface border border-surface-border px-3 py-2 font-mono text-sm"
            />
            <button
              onClick={copyUrl}
              className="flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium hover:bg-accent-hover transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
        <button
          onClick={() => setShareUrl(null)}
          className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
        >
          Create another drop
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label htmlFor="payload" className="block text-sm font-medium text-gray-300 mb-2">
          Payload
        </label>
        <textarea
          id="payload"
          value={payload}
          onChange={(e) => setPayload(e.target.value)}
          rows={8}
          placeholder="Paste your secret, API key, or one-time token here..."
          className="w-full rounded-lg bg-surface-raised border border-surface-border px-4 py-3 font-mono text-sm placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-accent/50 resize-y"
          required
        />
        <div className={`text-xs mt-1 ${overLimit ? 'text-danger' : 'text-gray-500'}`}>
          {byteCount.toLocaleString()} / {MAX_BYTES.toLocaleString()} bytes
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="delay" className="block text-sm font-medium text-gray-300 mb-2">
            Unlock delay
          </label>
          <select
            id="delay"
            value={delayMinutes}
            onChange={(e) => setDelayMinutes(Number(e.target.value))}
            className="w-full rounded-lg bg-surface-raised border border-surface-border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
          >
            {DELAY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ttl" className="block text-sm font-medium text-gray-300 mb-2">
            Time to live
          </label>
          <select
            id="ttl"
            value={ttlHours}
            onChange={(e) => setTtlHours(Number(e.target.value))}
            className="w-full rounded-lg bg-surface-raised border border-surface-border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
          >
            {TTL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || overLimit || !payload.trim()}
        className="w-full rounded-lg bg-accent px-4 py-3 font-medium hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? 'Creating...' : 'Create Drop'}
      </button>
    </form>
  );
}
