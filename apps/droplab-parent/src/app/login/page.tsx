'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (loginError) {
      setError(loginError.message);
    } else if (data.user) {
      router.push('/');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-indigo-50 flex flex-col items-center justify-center p-6">
      <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border-4 border-indigo-200">
        <h1 className="text-4xl font-bold text-indigo-600 mb-2 text-center">Welcome Back, Parent 👋</h1>
        <p className="text-indigo-400 text-center mb-8 font-medium">Log in to manage your family's franchise.</p>

        {error && (
          <div className="bg-red-50 border-2 border-red-200 text-red-600 p-3 rounded-xl mb-6 text-sm font-medium text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-indigo-700 font-bold mb-1 ml-1 text-sm">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-indigo-100 focus:border-indigo-400 focus:outline-none bg-indigo-50 transition-all font-medium"
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-indigo-700 font-bold mb-1 ml-1 text-sm">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-indigo-100 focus:border-indigo-400 focus:outline-none bg-indigo-50 transition-all font-medium"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-black p-4 rounded-2xl shadow-lg transform active:scale-95 transition-all mt-4 text-lg disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Sign In 🛡️'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-indigo-500 font-medium">
            New here?{' '}
            <Link href="/signup" className="text-indigo-700 font-black hover:underline">
              Create a parent account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
