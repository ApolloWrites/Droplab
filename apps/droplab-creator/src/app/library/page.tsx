'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

export default function SharedLibrary() {
  const [designs, setDesigns] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all', 'family', 'public'
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        try {
          const profileResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/auth/profile/${session.user.id}`);
          if (profileResp.ok) {
            const userData = await profileResp.json();
            setCurrentUser(userData);
          }
        } catch (e) {
          console.error('Failed to fetch profile in library:', e);
        }
      }
    };
    checkUser();
  }, []);

  const userId = currentUser?.id;

  const fetchShared = async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/library/shared?user_id=${userId}`);
      const data = await response.json();
      setDesigns(data);
    } catch (error) {
      console.error('Failed to fetch library:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchShared();
  }, [userId]);

  return (
    <main className="min-h-screen bg-slate-50 p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="mb-12 flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-black text-slate-900 mb-2">The Community Vault 🏛️</h1>
            <p className="text-slate-500 font-medium">Explore designs shared by your family and friends.</p>
          </div>
          <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-slate-200">
            {['all', 'family', 'public'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-6 py-2 rounded-xl font-bold capitalize transition-all ${
                  filter === f ? 'bg-blue-500 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </header>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
          </div>
        ) : designs.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border-4 border-dashed border-slate-200">
            <span className="text-6xl block mb-4">🏜️</span>
            <h2 className="text-2xl font-bold text-slate-400">Nothing shared yet!</h2>
            <p className="text-slate-400">Be the first to share a design from the Lab.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {designs.map((design: any) => (
              <div key={design.id} className="bg-white rounded-3xl overflow-hidden shadow-lg border border-slate-100 group hover:-translate-y-2 transition-all">
                <div className="aspect-square relative bg-slate-100">
                  <img 
                    src={design.image_url} 
                    alt={design.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-4 right-4 flex gap-2">
                    {design.shared_access?.[0]?.can_download && (
                      <span className="bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-blue-600 shadow-sm">
                        📥 Downloadable
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-6">
                  <h3 className="font-bold text-lg text-slate-900 mb-1">{design.title}</h3>
                  <p className="text-sm text-slate-500 mb-4 italic">"{design.prompt}"</p>
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-50">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs font-bold">
                        {design.user_id === userId ? 'You' : 'Friend'}
                      </div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        Shared to {design.shared_access?.[0]?.shared_with_type || 'Family'}
                      </span>
                    </div>
                    <button className="text-blue-500 hover:text-blue-700 font-bold text-sm">
                      Use in My Project →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
