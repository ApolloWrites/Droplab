'use client';

import { useState, useEffect } from 'react';

export default function ParentDashboard() {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState<'credits' | 'audit' | 'marketplaces' | 'info'>('credits');
  const [isLoading, setIsLoading] = useState(true);

  const orgId = 1; // Mocking org ID for now

  const fetchCredits = async () => {
    try {
      const response = await fetch(`http://localhost:8000/org/${orgId}/credits`);
      const data = await response.json();
      setBalance(data.balance);
      setTransactions(data.recent_transactions);
    } catch (error) {
      console.error('Failed to fetch credits:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const response = await fetch(`http://localhost:8000/org/${orgId}/audit-ledger`);
      const data = await response.json();
      setAuditLogs(data);
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
    }
  };

  const handleTopUp = async (amount: number) => {
    try {
      const response = await fetch(`http://localhost:8000/org/${orgId}/top-up?amount=${amount}`, {
        method: 'POST',
      });
      const data = await response.json();
      setBalance(data.new_balance);
      fetchCredits(); // Refresh transactions
      alert(`Successfully added ${amount} credits! 🚀`);
    } catch (error) {
      console.error('Top up failed:', error);
    }
  };

  const [users, setUsers] = useState([]);

  const fetchUsers = async () => {
    try {
      const response = await fetch(`http://localhost:8000/org/${orgId}/users`);
      const data = await response.json();
      setUsers(data);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  const toggleApproval = async (userId: number, currentVal: boolean) => {
    try {
      await fetch(`http://localhost:8000/user/${userId}/permissions?require_approval=${!currentVal}`, {
        method: 'PATCH',
      });
      fetchUsers();
    } catch (error) {
      console.error('Failed to toggle approval:', error);
    }
  };

  useEffect(() => {
    fetchCredits();
    fetchUsers();
    fetchAuditLogs();
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex justify-between items-end mb-12">
          <div>
            <h1 className="text-4xl font-black text-slate-900 mb-2">DropLab Parent Control 🛡️</h1>
            <p className="text-slate-500 font-medium">Manage your family business and creator seats.</p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 text-right">
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Current Plan</span>
            <span className="text-xl font-bold text-blue-600">Pro Family Plan</span>
          </div>
        </header>

        <div className="flex gap-4 mb-8">
          {['credits', 'audit', 'marketplaces', 'info'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-6 py-3 rounded-2xl font-bold transition-all uppercase tracking-widest text-xs ${
                activeTab === tab ? 'bg-blue-600 text-white shadow-lg' : 'bg-white text-slate-400 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab === 'credits' && '💰 Credits'}
              {tab === 'audit' && '🛡️ Audit Ledger'}
              {tab === 'marketplaces' && '🏬 Marketplaces'}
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
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold ${user.role === 'admin' ? 'bg-blue-500' : 'bg-purple-500'}`}>
                      {user.username[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold">{user.username} {user.role === 'admin' && '(You)'}</div>
                      <div className="text-xs text-slate-400">
                        {user.require_approval ? 'Approval Required' : 'Adult Mode (Pro)'}
                      </div>
                    </div>
                  </div>
                  {user.role !== 'admin' && (
                    <button 
                      onClick={() => toggleApproval(user.id, user.require_approval)}
                      className={`w-12 h-6 rounded-full transition-all relative ${user.require_approval ? 'bg-slate-700' : 'bg-green-500'}`}
                    >
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${user.require_approval ? 'left-1' : 'left-7'}`} />
                    </button>
                  )}
                </div>
              ))}
              <button className="w-full py-4 border-2 border-dashed border-slate-700 rounded-2xl text-slate-500 font-bold hover:border-slate-500 hover:text-slate-300 transition-all">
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
                {transactions.map((tx: any) => (
                  <tr key={tx.id} className="text-slate-700">
                    <td className="py-4 font-medium">{tx.user_id === 1 ? 'Parent' : 'Sky'}</td>
                    <td className="py-4">{tx.description}</td>
                    <td className={`py-4 font-bold ${tx.amount < 0 ? 'text-red-500' : 'text-green-500'}`}>
                      {tx.amount > 0 ? '+' : ''}{tx.amount}
                    </td>
                    <td className="py-4 text-sm text-slate-400">
                      {new Date(tx.timestamp).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    )}

    {activeTab === 'audit' && (
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-black text-slate-900">Parental Audit Ledger 🛡️</h2>
            <p className="text-slate-500 font-medium text-sm">A permanent record of all AI creative actions.</p>
          </div>
          <button onClick={fetchAuditLogs} className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all border border-slate-200">
            🔄 Refresh
          </button>
        </div>

        <div className="overflow-hidden">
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
              {auditLogs.map((log: any) => (
                <tr key={log.id} className="text-slate-700 group hover:bg-slate-50 transition-colors">
                  <td className="py-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">
                        U
                      </div>
                      <span className="font-bold text-sm">User #{log.user_id}</span>
                    </div>
                  </td>
                  <td className="py-6">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                      log.action_type === 'image_gen' ? 'bg-purple-100 text-purple-600' : 'bg-amber-100 text-amber-600'
                    }`}>
                      {log.action_type}
                    </span>
                  </td>
                  <td className="py-6">
                    <span className="font-black text-rose-500">-{log.credit_cost}</span>
                  </td>
                  <td className="py-6">
                    <div className="max-w-xs truncate text-xs text-slate-500 italic" title={JSON.stringify(log.details)}>
                      "{log.details?.prompt || 'No prompt recorded'}"
                    </div>
                  </td>
                  <td className="py-6 text-right">
                    <span className="text-[10px] font-medium text-slate-400">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </td>
                </tr>
              ))}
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
              { id: 'Etsy', icon: '🎨', color: 'bg-orange-500' },
              { id: 'Amazon', icon: '📦', color: 'bg-yellow-500' },
              { id: 'eBay', icon: '🏷️', color: 'bg-blue-500' },
              { id: 'TikTok', icon: '🎵', color: 'bg-slate-900' }
            ].map((m) => {
              // Note: marketplaces variable would be fetched from parent state if needed
              return (
                <div key={m.id} className="relative group">
                  <button 
                    className="w-full p-6 rounded-2xl border-2 transition-all flex flex-col items-center gap-4 border-slate-100 bg-slate-50 hover:border-blue-500 hover:bg-blue-50"
                  >
                    <span className="text-4xl">{m.icon}</span>
                    <span className="font-black text-sm">{m.id}</span>
                    <span className="text-[10px] font-bold uppercase opacity-50">Connect API</span>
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
              <p className="text-indigo-300">Platforms that handle the printing and shipping for you automatically.</p>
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
              { id: 'Teepublic', icon: '🧢', desc: 'Curated Designs' }
            ].map((p) => (
                <button 
                  key={p.id}
                  className="p-4 rounded-2xl border bg-white/5 hover:bg-white/10 border-white/10 transition-all text-left"
                >
                  <div className="text-2xl mb-2">{p.icon}</div>
                  <div className="font-bold text-sm">{p.id}</div>
                  <div className="text-[9px] font-black uppercase opacity-40 mt-1">{p.desc}</div>
                </button>
            ))}
          </div>
        </div>
      </div>
    )}

    {activeTab === 'info' && (
      <div className="space-y-8 mb-12">
        <div className="bg-white rounded-3xl p-12 shadow-xl border border-slate-100">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-4xl font-black text-slate-900 mb-6 text-center underline decoration-blue-500 underline-offset-8">How Dropshipping Works 🚀</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 my-12 relative">
              <div className="absolute top-1/2 left-0 right-0 h-1 bg-slate-100 -translate-y-1/2 hidden md:block" />
              {[
                { step: 1, title: "Design", icon: "🎨", desc: "You create characters and stories in DropLab." },
                { step: 2, title: "List", icon: "📑", desc: "We push the design to your store automatically." },
                { step: 3, title: "Profit", icon: "💰", desc: "Customer buys, vendor prints & ships. You keep the profit!" }
              ].map((s) => (
                <div key={s.step} className="relative z-10 bg-white p-6 rounded-2xl border-2 border-slate-100 text-center">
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
