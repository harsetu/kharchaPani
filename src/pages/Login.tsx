import { FormEvent, useState } from 'react';
import { useAuth } from '../auth';
import { hasApi } from '../lib/api';

export default function Login() {
  const { signIn, loading, error } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await signIn(username, password);
    } catch {
      // error shown from context
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-900 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <p className="text-3xl font-extrabold tracking-tight text-white">
            kharcha<span className="text-brand">Pani</span>
          </p>
          <p className="text-sm font-medium text-navy-200">by Har setu</p>
        </div>
        <form onSubmit={onSubmit} className="card space-y-4 p-6">
          <h1 className="text-lg font-bold text-navy-900">Sign in</h1>
          {!hasApi() && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
              The app is not connected yet. Set the Apps Script web-app URL in the environment
              settings, then reload.
            </p>
          )}
          <label className="block">
            <span className="label">Username</span>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="block">
            <span className="label">Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          <button className="btn-accent w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
