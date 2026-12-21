'use client';

import { useState, useEffect } from 'react';

export default function ParentDashboard() {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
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
      </div>
    </main>
  );
}
