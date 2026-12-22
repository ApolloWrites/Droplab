'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    // Check for errors in URL
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('error') === 'profile_not_found') {
        setError('Your account was created but your profile was missing. Please try signing up again or contact support.');
      }
    }
  }, []);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          discount_code: discountCode,
        },
      },
    });

    if (signupError) {
      setError(signupError.message);
    } else if (data.user) {
      router.push('/');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-sky-50 flex flex-col items-center justify-center p-6">
      <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border-4 border-sky-200">
        <h1 className="text-4xl font-bold text-sky-600 mb-2 text-center">Join DropLab! 🚀</h1>
        <p className="text-sky-400 text-center mb-8 font-medium">Create your own merch brand today.</p>

        {error && (
          <div className="bg-red-50 border-2 border-red-200 text-red-600 p-3 rounded-xl mb-6 text-sm font-medium text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label className="block text-sky-700 font-bold mb-1 ml-1 text-sm">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-sky-100 focus:border-sky-400 focus:outline-none bg-sky-50 transition-all font-medium"
              placeholder="DesignStar"
              required
            />
          </div>

          <div>
            <label className="block text-sky-700 font-bold mb-1 ml-1 text-sm">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-sky-100 focus:border-sky-400 focus:outline-none bg-sky-50 transition-all font-medium"
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-sky-700 font-bold mb-1 ml-1 text-sm">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-sky-100 focus:border-sky-400 focus:outline-none bg-sky-50 transition-all font-medium"
              placeholder="••••••••"
              required
            />
          </div>

          <div>
            <label className="block text-sky-700 font-bold mb-1 ml-1 text-sm italic">Discount Code (Optional)</label>
            <input
              type="text"
              value={discountCode}
              onChange={(e) => setDiscountCode(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-pink-100 focus:border-pink-400 focus:outline-none bg-pink-50 transition-all font-medium"
              placeholder="DROPLAB_BETA"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-sky-500 hover:bg-sky-600 text-white font-black p-4 rounded-2xl shadow-lg transform active:scale-95 transition-all mt-4 text-lg disabled:opacity-50"
          >
            {loading ? 'Starting...' : 'Let\'s Go! 🎨'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-sky-500 font-medium">
            Already have an account?{' '}
            <Link href="/login" className="text-sky-700 font-black hover:underline">
              Log in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
