'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

export default function ParentDashboard() {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [marketplaces, setMarketplaces] = useState<any[]>([]);
  const [designs, setDesigns] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'credits' | 'audit' | 'marketplaces' | 'designs' | 'settings' | 'info'>('credits');
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [org, setOrg] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  // Modal state for Add Seat
  const [isAddSeatOpen, setIsAddSeatOpen] = useState(false);
  const [newSeatEmail, setNewSeatEmail] = useState('');
  const [newSeatUsername, setNewSeatUsername] = useState('');

  const router = useRouter();

  const fetchConfig = async (userId: number) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/user/${userId}/config`);
      const data = await response.json();
      setConfig(data);
    } catch (error) {
      console.error('Failed to fetch config:', error);
    }
  };

  const handleUpdateUser = async (username: string) => {
    if (!currentUser?.id) return;
    setIsSaving(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/user/${currentUser.id}?username=${encodeURIComponent(username)}`, {
        method: 'PATCH',
      });
      if (response.ok) {
        const data = await response.json();
        setCurrentUser(prev => prev ? { ...prev, username: data.username } : null);
        alert('Username updated! 👋');
      }
    } catch (error) {
      console.error('Failed to update user:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateOrg = async (name: string) => {
    if (!orgId) return;
    setIsSaving(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/settings?name=${encodeURIComponent(name)}`, {
        method: 'PATCH',
      });
      if (response.ok) {
        const data = await response.json();
        setOrg(prev => prev ? { ...prev, name: data.name } : null);
        alert('Brand name updated! 🏷️');
      }
    } catch (error) {
      console.error('Failed to update org:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateConfig = async (updates: any) => {
    if (!currentUser?.id) return;
    setIsSaving(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/user/${currentUser.id}/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await response.json();
      setConfig(data);
      alert('Settings updated successfully! 🛡️');
    } catch (error) {
      console.error('Failed to update config:', error);
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
        return;
      }

      // Fetch public user record to get org_id
      try {
        const profileResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/auth/profile/${session.user.id}`);
        if (profileResp.ok) {
          const userData = await profileResp.json();
          setCurrentUser(userData);
          setOrg(userData.organization);
          fetchConfig(userData.id);
          setIsLoading(false);
          return;
        }
      } catch (e) {
        console.error('Failed to fetch profile via API:', e);
      }

      // Fallback to Supabase if API fails or doesn't have it yet
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*, organization:organizations!users_org_id_fkey(*)')
        .eq('auth_user_id', session.user.id)
        .single();

      if (userError || !userData) {
        console.error('Failed to fetch user data. Trying to create missing profile...', userError);
        
        // AUTO-HEALING: Attempt to manually trigger the creation if it's missing
        try {
          const createResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/1/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: session.user.email,
              username: session.user.user_metadata?.username || session.user.email?.split('@')[0],
              full_name: session.user.user_metadata?.full_name,
              role: 'admin',
              require_approval: false,
              auth_user_id: session.user.id
            }),
          });
          
          if (createResp.ok) {
            const retryResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/auth/profile/${session.user.id}`);
            if (retryResp.ok) {
              const retryData = await retryResp.json();
              if (retryData) {
                setCurrentUser(retryData);
                setOrg(retryData.organization);
                fetchConfig(retryData.id);
                setIsLoading(false);
                return;
              }
            }
          }
        } catch (e) {
          console.error('Auto-healing failed:', e);
        }

        await supabase.auth.signOut();
        router.push('/signup?error=profile_not_found');
        return;
      }

      setCurrentUser(userData);
      setOrg(userData.organization);
      fetchConfig(userData.id);
      setIsLoading(false);
    };

    checkUser();
  }, [router]);

  const orgId = org?.id;

  const fetchCredits = async () => {
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/credits`);
      const data = await response.json();
      setBalance(data.balance || 0);
      setTransactions(data.recent_transactions || []);
    } catch (error) {
      console.error('Failed to fetch credits:', error);
    }
  };

  const fetchUsers = async () => {
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/users`);
      const data = await response.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  const fetchAuditLogs = async () => {
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/audit-ledger`);
      const data = await response.json();
      setAuditLogs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
    }
  };

  const fetchMarketplaces = async () => {
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/marketplaces`);
      const data = await response.json();
      setMarketplaces(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch marketplaces:', error);
    }
  };

  const handleTopUp = async (amount: number) => {
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/top-up?amount=${amount}`, {
        method: 'POST',
      });
      const data = await response.json();
      setBalance(data.new_balance);
      fetchCredits();
      alert(`Successfully added ${amount} credits! 🚀`);
    } catch (error) {
      console.error('Top up failed:', error);
    }
  };

  const toggleApproval = async (userId: number, currentVal: boolean) => {
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/user/${userId}/permissions?require_approval=${!currentVal}`, {
        method: 'PATCH',
      });
      fetchUsers();
    } catch (error) {
      console.error('Failed to toggle approval:', error);
    }
  };

  const handleAddSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${orgId}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newSeatEmail,
          username: newSeatUsername,
          role: 'creator',
          require_approval: true
        }),
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Failed to add seat');
      }

      alert('Child account created! They can now log in.');
      setIsAddSeatOpen(false);
      setNewSeatEmail('');
      setNewSeatUsername('');
      fetchUsers();
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const connectMarketplace = async (platform: string) => {
    if (!orgId) return;
    const normalized = platform.toLowerCase().replace(/\s+/g, '_');
    const config = { api_key: 'mock_key_' + Math.random().toString(36).substring(7) };
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/marketplaces/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: orgId,
          platform: normalized,
          api_config: config,
          settings: { auto_sync: true },
        }),
      });
      const data = await response.json();
      if (data.status === 'connected') {
        alert(`Connected to ${platform}! 🚀`);
        fetchMarketplaces();
      }
    } catch (error) {
      console.error('Connection failed:', error);
    }
  };

  const fetchDesigns = async () => {
    if (!orgId) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/creator/designs`);
      const data = await response.json();
      // Filter for this org
      setDesigns(Array.isArray(data) ? data.filter((d: any) => d.org_id === orgId) : []);
    } catch (error) {
      console.error('Failed to fetch designs:', error);
    }
  };

  const approveDesign = async (designId: number) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/design/${designId}/approve`, {
        method: 'POST',
      });
      if (response.ok) {
        alert('Design Approved! 🚀 It can now be listed on marketplaces.');
        fetchDesigns();
      }
    } catch (error) {
      console.error('Failed to approve design:', error);
    }
  };

  useEffect(() => {
    if (orgId) {
      fetchCredits();
      fetchUsers();
      fetchAuditLogs();
      fetchMarketplaces();
      fetchDesigns();
    }
  }, [orgId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-xl font-bold text-slate-400 animate-pulse">Loading Dashboard...</div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex justify-between items-end mb-12">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-black text-slate-900">DropLab Parent Control 🛡️</h1>
              <a 
                href={process.env.NEXT_PUBLIC_CREATOR_URL || "http://localhost:3000"} 
                target="_blank" 
                rel="noopener noreferrer"
                className="bg-sky-100 text-sky-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest hover:bg-sky-200 transition-colors"
              >
                Switch to Creator Mode 🚀
              </a>
            </div>
            <p className="text-slate-500 font-medium">Manage your family business, audit logs, and creator seats.</p>
          </div>
          <div className="flex flex-col gap-2 items-end text-right">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
              <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Organization</span>
              <span className="text-xl font-bold text-blue-600">{org?.name || 'My Lab'}</span>
            </div>
            <button 
              onClick={handleSignOut}
              className="text-xs font-bold text-slate-400 hover:text-red-500 transition-colors"
            >
              Sign Out →
            </button>
          </div>
        </header>

        <div className="flex flex-wrap gap-4 mb-8">
          {(['credits', 'audit', 'marketplaces', 'designs', 'settings', 'info'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 rounded-2xl font-bold transition-all uppercase tracking-widest text-xs ${
                activeTab === tab
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'bg-white text-slate-400 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab === 'credits' && '💰 Credits'}
              {tab === 'audit' && '🛡️ Audit Ledger'}
              {tab === 'marketplaces' && '🏬 Marketplaces'}
              {tab === 'designs' && '🎨 Designs'}
              {tab === 'settings' && '⚙️ Settings'}
              {tab === 'info' && '📚 Guide'}
            </button>
          ))}
        </div>

        {activeTab === 'credits' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
              {/* Credit Balance Card */}
              <div className="md:col-span-2 bg-white rounded-3xl p-8 shadow-xl border border-slate-100 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Total AI Credits</h2>
                  <div className="flex items-baseline gap-4">
                    <span className="text-7xl font-black text-slate-900">{balance}</span>
                    <span className="text-xl font-bold text-slate-400">Credits Remaining</span>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Quick Top-Up</h3>
                  <div className="flex gap-4">
                    {[50, 100, 500].map((amount) => (
                      <button
                        key={amount}
                        onClick={() => handleTopUp(amount)}
                        className="flex-1 py-3 px-6 bg-blue-50 text-blue-600 rounded-xl font-bold hover:bg-blue-600 hover:text-white transition-all border-2 border-blue-100"
                      >
                        +{amount}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Seat Management Card */}
              <div className="bg-slate-900 rounded-3xl p-8 shadow-xl text-white">
                <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">Family Seats</h2>
                <div className="space-y-6">
                  {users.map((user: any) => (
                    <div key={user.id} className="flex items-center justify-between group">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center font-bold ${
                            user.role === 'admin' ? 'bg-blue-500' : 'bg-purple-500'
                          }`}
                        >
                          {user.username?.[0]?.toUpperCase() || 'U'}
                        </div>
                        <div>
                          <div className="font-bold">
                            {user.username} {user.role === 'admin' && '(You)'}
                          </div>
                          <div className="text-xs text-slate-400">
                            {user.require_approval ? 'Approval Required' : 'Adult Mode (Pro)'}
                          </div>
                        </div>
                      </div>
                      {user.role !== 'admin' && (
                        <button
                          onClick={() => toggleApproval(user.id, user.require_approval)}
                          aria-label={`Toggle approval requirement for ${user.username}`}
                          className={`w-12 h-6 rounded-full transition-all relative ${
                            user.require_approval ? 'bg-slate-700' : 'bg-green-500'
                          }`}
                        >
                          <div
                            className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                              user.require_approval ? 'left-1' : 'left-7'
                            }`}
                          />
                        </button>
                      )}
                    </div>
                  ))}
                  <button 
                    onClick={() => setIsAddSeatOpen(true)}
                    className="w-full py-4 border-2 border-dashed border-slate-700 rounded-2xl text-slate-500 font-bold hover:border-slate-500 hover:text-slate-300 transition-all"
                  >
                    + Add Seat ($9/mo)
                  </button>
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-100">
              <h2 className="text-xl font-bold text-slate-900 mb-6">Recent AI Activity</h2>
              <div className="overflow-hidden">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 text-sm font-bold">
                      <th className="pb-4">User</th>
                      <th className="pb-4">Action</th>
                      <th className="pb-4">Cost</th>
                      <th className="pb-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {transactions.map((tx: any) => {
                      const user = users.find(u => u.id === tx.user_id);
                      return (
                        <tr key={tx.id} className="text-slate-700">
                          <td className="py-4 font-medium">{user?.username || `User #${tx.user_id}`}</td>
                          <td className="py-4">{tx.description}</td>
                          <td className={`py-4 font-bold ${tx.amount < 0 ? 'text-red-500' : 'text-green-500'}`}>
                            {tx.amount > 0 ? '+' : ''}
                            {tx.amount}
                          </td>
                          <td className="py-4 text-sm text-slate-400">
                            {new Date(tx.timestamp).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === 'audit' && (
          <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h2 className="text-2xl font-black text-slate-900">Parental Audit Ledger 🛡️</h2>
                <p className="text-slate-500 font-medium text-sm">
                  A permanent record of all AI creative actions, prompts, and storage paths.
                </p>
              </div>
              <button
                onClick={fetchAuditLogs}
                className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all border border-slate-200 font-bold text-xs"
              >
                🔄 Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                    <th className="pb-4">User</th>
                    <th className="pb-4">Action Type</th>
                    <th className="pb-4">Cost</th>
                    <th className="pb-4">Prompt Context</th>
                    <th className="pb-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-400 italic">
                        No audit events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log: any) => {
                      const user = users.find(u => u.id === log.user_id);
                      return (
                        <tr key={log.id} className="text-slate-700 group hover:bg-slate-50 transition-colors">
                          <td className="py-6">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">
                                {user?.username?.[0]?.toUpperCase() || 'U'}
                              </div>
                              <span className="font-bold text-sm">{user?.username || `User #${log.user_id}`}</span>
                            </div>
                          </td>
                          <td className="py-6">
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                                log.action_type === 'image_gen'
                                  ? 'bg-purple-100 text-purple-600'
                                  : 'bg-amber-100 text-amber-600'
                              }`}
                            >
                              {log.action_type}
                            </span>
                          </td>
                          <td className="py-6">
                            <span className="font-black text-rose-500">-{log.credit_cost}</span>
                          </td>
                          <td className="py-6">
                            <div
                              className="max-w-xs truncate text-xs text-slate-500 italic"
                              title={JSON.stringify(log.details)}
                            >
                              &ldquo;{log.details?.prompt || 'No prompt recorded'}&rdquo;
                            </div>
                          </td>
                          <td className="py-6 text-right">
                            <span className="text-[10px] font-medium text-slate-400">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'marketplaces' && (
          <div className="space-y-8 mb-12">
            {/* Bucket 1: Major Marketplaces */}
            <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Direct Marketplace Hub 🏬</h2>
                  <p className="text-slate-500">Connect your family business directly to where people shop.</p>
                </div>
                <span className="bg-green-100 text-green-600 px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest">
                  Bucket 1: Direct API
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { id: 'Etsy', icon: '🎨' },
                  { id: 'Amazon', icon: '📦' },
                  { id: 'eBay', icon: '🏷️' },
                  { id: 'TikTok', icon: '🎵' },
                ].map((m) => {
                  const isConnected = marketplaces.some(
                    (conn) => String(conn.platform).toLowerCase() === m.id.toLowerCase()
                  );
                  return (
                    <div key={m.id} className="relative group">
                      <button
                        onClick={() => !isConnected && connectMarketplace(m.id)}
                        disabled={isConnected}
                        className={`w-full p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-4 ${
                          isConnected
                            ? 'border-green-500 bg-green-50 text-green-700'
                            : 'border-slate-100 bg-slate-50 hover:border-blue-500 hover:bg-blue-50'
                        }`}
                      >
                        <span className="text-4xl">{m.icon}</span>
                        <span className="font-black text-sm">
                          {m.id} {isConnected ? '✅' : ''}
                        </span>
                        {!isConnected && <span className="text-[10px] font-bold uppercase opacity-50">Connect API</span>}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bucket 2: All-in-One Marketplaces */}
            <div className="bg-indigo-900 rounded-3xl p-8 shadow-xl text-white">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black">All-in-One Marketplaces 🛒</h2>
                  <p className="text-indigo-300">Platforms that handle printing and shipping automatically.</p>
                </div>
                <span className="bg-indigo-500/20 text-indigo-200 px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest border border-indigo-500/30">
                  Bucket 2: Managed
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { id: 'Amazon KDP', icon: '📖', desc: 'Books & Journals' },
                  { id: 'Amazon Merch', icon: '👕', desc: 'Apparel & Accessories' },
                  { id: 'Redbubble', icon: '🎨', desc: 'Artist Marketplace' },
                  { id: 'Teepublic', icon: '🧢', desc: 'Curated Designs' },
                ].map((p) => {
                  const normalized = p.id.toLowerCase().replace(/\s+/g, '_');
                  const isConnected = marketplaces.some((conn) => String(conn.platform).toLowerCase() === normalized);
                  return (
                    <button
                      key={p.id}
                      onClick={() => !isConnected && connectMarketplace(p.id)}
                      disabled={isConnected}
                      className={`p-4 rounded-2xl border transition-all text-left ${
                        isConnected
                          ? 'bg-green-500/20 border-green-500/50'
                          : 'bg-white/5 hover:bg-white/10 border-white/10'
                      }`}
                    >
                      <div className="text-2xl mb-2">{p.icon}</div>
                      <div className="font-bold text-sm">
                        {p.id} {isConnected ? '✅' : ''}
                      </div>
                      <div className="text-[9px] font-black uppercase opacity-40 mt-1">{p.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bucket 3: POD Developer APIs */}
            <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">POD Fulfillment Partners 🏭</h2>
                  <p className="text-slate-500">Connect to industrial printers via API to fulfill custom orders.</p>
                </div>
                <span className="bg-blue-100 text-blue-600 px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest">
                  Bucket 3: Developer API
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { id: 'Printify', icon: '🖨️', detail: '300+ Print Providers worldwide. Best for global reach.' },
                  { id: 'Printful', icon: '📦', detail: 'In-house fulfillment and embroidery. Best for quality control.' },
                ].map((p) => {
                  const isConnected = marketplaces.some(
                    (conn) => String(conn.platform).toLowerCase() === p.id.toLowerCase()
                  );
                  return (
                    <div
                      key={p.id}
                      className={`p-6 rounded-2xl border-2 flex items-center justify-between gap-6 transition-all ${
                        isConnected ? 'border-green-500 bg-green-50' : 'border-slate-50 bg-slate-50 hover:border-blue-500'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="text-4xl">{p.icon}</div>
                        <div>
                          <div className="font-black text-slate-900">{p.id}</div>
                          <p className="text-[10px] text-slate-500 font-medium max-w-[200px]">{p.detail}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => !isConnected && connectMarketplace(p.id)}
                        disabled={isConnected}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest ${
                          isConnected ? 'bg-green-500 text-white' : 'bg-blue-600 text-white'
                        }`}
                      >
                        {isConnected ? 'Connected' : 'Link API'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'designs' && (
          <div className="space-y-8 mb-12">
            <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Design Approval Queue 🎨</h2>
                  <p className="text-slate-500 font-medium text-sm">
                    Review and approve your child's creations before they go live.
                  </p>
                </div>
                <button
                  onClick={fetchDesigns}
                  className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all border border-slate-200 font-bold text-xs"
                >
                  🔄 Refresh
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {designs.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-slate-400 italic">
                    No designs submitted for review yet.
                  </div>
                ) : (
                  designs.map((design: any) => (
                    <div key={design.id} className="bg-slate-50 rounded-2xl overflow-hidden border border-slate-100 flex flex-col">
                      <div className="aspect-square w-full bg-slate-200 relative group">
                        <img 
                          src={design.image_url} 
                          alt={design.title} 
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4">
                          <p className="text-white text-[10px] font-bold text-center leading-tight line-clamp-4">
                            &ldquo;{design.prompt}&rdquo;
                          </p>
                        </div>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start mb-1">
                            <h3 className="font-bold text-slate-900 truncate flex-1">{design.title}</h3>
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                              design.status === 'approved' ? 'bg-green-100 text-green-600' : 'bg-amber-100 text-amber-600'
                            }`}>
                              {design.status}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-bold uppercase mb-4">
                            By {users.find(u => u.id === design.user_id)?.username || 'Unknown'}
                          </p>
                        </div>
                        {design.status !== 'approved' && (
                          <button 
                            onClick={() => approveDesign(design.id)}
                            className="w-full py-2 bg-blue-600 text-white rounded-lg font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-md"
                          >
                            Approve for Market
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-8 mb-12">
            <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
              <h2 className="text-2xl font-black text-slate-900 mb-6 text-center">⚙️ Settings</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div className="space-y-8">
                  <div className="space-y-6">
                    <h3 className="text-lg font-bold text-slate-900 border-b pb-2">Parent Profile</h3>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Email</label>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-500 font-medium">
                        {currentUser?.email}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Username</label>
                      <div className="flex gap-2">
                        <input 
                          id="settings-username"
                          type="text" 
                          defaultValue={currentUser?.username}
                          className="flex-1 p-3 bg-white rounded-xl border-2 border-slate-100 focus:border-blue-400 focus:outline-none transition-all font-medium"
                        />
                        <button 
                          onClick={() => {
                            const val = (document.getElementById('settings-username') as HTMLInputElement).value;
                            handleUpdateUser(val);
                          }}
                          className="bg-blue-600 text-white px-4 rounded-xl font-bold text-xs"
                        >
                          Update
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h3 className="text-lg font-bold text-slate-900 border-b pb-2">Parental Controls 🛡️</h3>
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <div>
                        <div className="font-bold text-slate-900">Adult Mode</div>
                        <div className="text-xs text-slate-500">Enable advanced features and unfiltered AI.</div>
                      </div>
                      <button 
                        onClick={() => handleUpdateConfig({ adult_mode_enabled: !config?.adult_mode_enabled })}
                        className={`w-12 h-6 rounded-full transition-all relative ${config?.adult_mode_enabled ? 'bg-green-500' : 'bg-slate-300'}`}
                      >
                        <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${config?.adult_mode_enabled ? 'left-7' : 'left-1'}`} />
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Daily Credit Spending Limit</label>
                      <div className="flex items-center gap-4">
                        <input 
                          type="range" 
                          min="10" 
                          max="500" 
                          step="10"
                          value={config?.parental_controls?.spending_limit || 50}
                          onChange={(e) => handleUpdateConfig({ 
                            parental_controls: { ...config?.parental_controls, spending_limit: parseInt(e.target.value) } 
                          })}
                          className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        />
                        <span className="font-black text-blue-600 w-12 text-right">{config?.parental_controls?.spending_limit || 50}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-8">
                  <div className="space-y-6">
                    <h3 className="text-lg font-bold text-slate-900 border-b pb-2">Organization</h3>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Org ID</label>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-500 font-medium">
                        #{org?.id}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Brand Name</label>
                      <div className="flex gap-2">
                        <input 
                          id="settings-org-name"
                          type="text" 
                          defaultValue={org?.name}
                          className="flex-1 p-3 bg-white rounded-xl border-2 border-slate-100 focus:border-blue-400 focus:outline-none transition-all font-medium"
                        />
                        <button 
                          onClick={() => {
                            const val = (document.getElementById('settings-org-name') as HTMLInputElement).value;
                            handleUpdateOrg(val);
                          }}
                          className="bg-blue-600 text-white px-4 rounded-xl font-bold text-xs"
                        >
                          Update
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h3 className="text-lg font-bold text-slate-900 border-b pb-2">Safety Filters</h3>
                    <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl">
                      <p className="text-xs text-blue-700 font-medium leading-relaxed">
                        DropLab uses <strong>Guardrail AI</strong> to automatically filter sensitive content for child accounts. Adult Mode only applies to the Parent account.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'info' && (
          <div className="space-y-8 mb-12">
            <div className="bg-white rounded-3xl p-12 shadow-xl border border-slate-100">
              <div className="max-w-3xl mx-auto">
                <h2 className="text-4xl font-black text-slate-900 mb-6 text-center underline decoration-blue-500 underline-offset-8">
                  How Dropshipping Works 🚀
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 my-12 relative">
                  <div className="absolute top-1/2 left-0 right-0 h-1 bg-slate-100 -translate-y-1/2 hidden md:block" />
                  {[
                    { step: 1, title: 'Design', icon: '🎨', desc: 'You create characters and stories in DropLab.' },
                    { step: 2, title: 'List', icon: '📑', desc: 'We push the design to your store automatically.' },
                    { step: 3, title: 'Profit', icon: '💰', desc: 'Customer buys, vendor prints & ships. You keep the profit!' },
                  ].map((s) => (
                    <div
                      key={s.step}
                      className="relative z-10 bg-white p-6 rounded-2xl border-2 border-slate-100 text-center"
                    >
                      <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center font-black mx-auto mb-4 border-4 border-white shadow-lg">
                        {s.step}
                      </div>
                      <div className="text-3xl mb-2">{s.icon}</div>
                      <h3 className="font-black text-slate-900 mb-2 uppercase tracking-widest text-sm">{s.title}</h3>
                      <p className="text-xs text-slate-500 font-medium leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Seat Modal */}
      {isAddSeatOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl border-4 border-blue-100">
            <h2 className="text-2xl font-black text-slate-900 mb-2 text-center">Add Creator Seat 🎨</h2>
            <p className="text-slate-500 text-center mb-6 text-sm">Create a separate login for your child.</p>
            
            <form onSubmit={handleAddSeat} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Child's Username</label>
                <input 
                  type="text" 
                  value={newSeatUsername}
                  onChange={e => setNewSeatUsername(e.target.value)}
                  placeholder="SkyDesign"
                  className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-slate-100 focus:border-blue-400 focus:outline-none transition-all font-medium"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Child's Email (or placeholder)</label>
                <input 
                  type="email" 
                  value={newSeatEmail}
                  onChange={e => setNewSeatEmail(e.target.value)}
                  placeholder="sky@example.com"
                  className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-slate-100 focus:border-blue-400 focus:outline-none transition-all font-medium"
                  required
                />
              </div>
              <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 text-amber-700 text-xs font-medium">
                Note: Child accounts default to "Approval Required" mode for safety.
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setIsAddSeatOpen(false)}
                  className="flex-1 px-6 py-4 bg-slate-100 text-slate-500 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-6 py-4 bg-blue-600 text-white rounded-2xl font-black shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
                >
                  Add Seat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
