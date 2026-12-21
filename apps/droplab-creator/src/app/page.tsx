'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import CharacterViewer from '@/components/CharacterViewer';

export default function CreatorDashboard() {
  const [view, setView] = useState('hub'); // hub, create-world, create-brand, quick-design
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
        return;
      }

      try {
        const profileResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/auth/profile/${session.user.id}`);
        if (profileResp.ok) {
          const userData = await profileResp.json();
          setCurrentUser(userData);
          setIsLoading(false);
          return;
        }
      } catch (e) {
        console.error('Failed to fetch profile via API:', e);
      }

      const { data: userData, error } = await supabase
        .from('users')
        .select('*')
        .eq('auth_user_id', session.user.id)
        .single();

      if (error || !userData) {
        console.error('User record not found');
        // AUTO-HEALING for Creator app as well
        try {
          const createResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/1/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: session.user.email,
              username: session.user.user_metadata?.username || session.user.email?.split('@')[0],
              full_name: session.user.user_metadata?.full_name,
              role: 'creator',
              require_approval: true,
              auth_user_id: session.user.id
            }),
          });
          
          if (createResp.ok) {
            const retryResp = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/auth/profile/${session.user.id}`);
            if (retryResp.ok) {
              const retryData = await retryResp.json();
              if (retryData) {
                setCurrentUser(retryData);
                setIsLoading(false);
                return;
              }
            }
          }
        } catch (e) {
          console.error('Auto-healing failed:', e);
        }
        return;
      }

      setCurrentUser(userData);
      setIsLoading(false);
    };
    checkUser();
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-2xl font-black text-slate-300 animate-pulse uppercase tracking-[0.2em]">Loading Lab...</div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] p-6 lg:p-12 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto">
        {/* Header with User Info */}
        <header className="flex justify-between items-center mb-12">
          <nav className="flex items-center gap-2 text-sm font-bold text-slate-400">
            <button onClick={() => setView('hub')} className="hover:text-blue-600 transition-colors uppercase">DROPLAB HUB</button>
            {currentUser?.role === 'admin' && (
              <>
                <span>/</span>
                <a 
                  href={process.env.NEXT_PUBLIC_PARENT_URL || "http://localhost:3001"} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:text-indigo-600 transition-colors uppercase text-indigo-400"
                >
                  Parent Control 🛡️
                </a>
              </>
            )}
            {view !== 'hub' && (
              <>
                <span>/</span>
                <span className="text-blue-600 uppercase tracking-wider">{view.replace('-', ' ')}</span>
              </>
            )}
          </nav>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs font-black text-slate-400 uppercase tracking-widest">Active Creator</div>
              <div className="font-black text-slate-900">{currentUser?.username}</div>
            </div>
            <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center font-black text-xl shadow-lg">
              {currentUser?.username?.[0]?.toUpperCase()}
            </div>
            <button 
              onClick={async () => {
                await supabase.auth.signOut();
                router.push('/login');
              }}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400"
              title="Sign Out"
            >
              🚪
            </button>
          </div>
        </header>

        {view === 'hub' && <HubView setView={setView} currentUser={currentUser} />}
        {view === 'create-world' && <CreateWorldView setView={setView} currentUser={currentUser} />}
        {view === 'create-brand' && <CreateBrandView setView={setView} currentUser={currentUser} />}
        {view === 'create-character' && <CreateCharacterView setView={setView} currentUser={currentUser} />}
        {view === 'story-lab' && <StoryLabView setView={setView} currentUser={currentUser} />}
        {view === 'quick-design' && <QuickDesignView setView={setView} currentUser={currentUser} />}
        {view === 'radar' && <PersonalizedRadarView setView={setView} currentUser={currentUser} />}
      </div>
    </main>
  );
}

function HubView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  const [tree, setTree] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!currentUser?.org_id) return;
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${currentUser.org_id}/tree`)
      .then(res => res.json())
      .then(data => {
        setTree(data);
        const initial: Record<string, boolean> = {};
        data.forEach((w: any) => {
          initial[w.id] = true;
          w.children?.forEach((c: any) => {
            initial[c.id] = true;
          });
        });
        setExpanded(initial);
      });
  }, [currentUser]);

  const toggle = (id: string) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="animate-in fade-in duration-500">
      <header className="mb-12">
        <h1 className="text-5xl font-black tracking-tight mb-4">What are we building today? 🚀</h1>
        <p className="text-xl text-slate-500 font-medium">Create a new universe or drop some fresh merch.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card 
          title="New World" 
          desc="Build a whole universe with its own rules, history, and magic."
          icon="🌎"
          color="bg-emerald-500"
          onClick={() => setView('create-world')}
        />
        <Card 
          title="New Brand" 
          desc="Create a character series or a brand identity."
          icon="✨"
          color="bg-blue-500"
          onClick={() => setView('create-brand')}
        />
        <Card 
          title="New Character" 
          desc="Add a persistent character to one of your brands."
          icon="🐱"
          color="bg-purple-500"
          onClick={() => setView('create-character')}
        />
        <Card 
          title="Story Lab" 
          desc="Write books and series in your universes with Claude."
          icon="📖"
          color="bg-indigo-500"
          onClick={() => setView('story-lab')}
        />
        <Card 
          title="Quick Design" 
          desc="Just need a one-off shirt or sticker? Start here."
          icon="⚡"
          color="bg-amber-500"
          onClick={() => setView('quick-design')}
        />
        <Card 
          title="Niche Radar" 
          desc="See what's hot right now and find easy-to-sell ideas."
          icon="📡"
          color="bg-rose-500"
          onClick={() => setView('radar')}
        />
      </div>

      <section className="mt-16">
        <h2 className="text-2xl font-bold mb-8 flex items-center gap-3">
          The Universe Tree <span className="text-sm font-normal text-slate-400 font-mono bg-slate-100 px-3 py-1 rounded-full">Interactive View</span>
        </h2>
        <div className="bg-white rounded-[2.5rem] p-10 border border-slate-100 shadow-xl overflow-hidden">
          {tree.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-medium italic">
              Your universe is empty... for now. ✨
            </div>
          ) : (
            <div className="space-y-4">
              {tree.map(node => (
                <TreeNode key={node.id} node={node} expanded={expanded} onToggle={toggle} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function TreeNode({ node, expanded, onToggle, depth = 0 }: { node: any, expanded: any, onToggle: any, depth?: number }) {
  const isExpanded = expanded[node.id];
  const hasChildren = node.children && node.children.length > 0;
  
  const icons: Record<string, string> = {
    world: '🌎',
    brand: '✨',
    character: '🐱',
    book: '📖'
  };

  const colors: Record<string, string> = {
    world: 'bg-emerald-50 border-emerald-100 text-emerald-700',
    brand: 'bg-blue-50 border-blue-100 text-blue-700',
    character: 'bg-purple-50 border-purple-100 text-purple-700',
    book: 'bg-amber-50 border-amber-100 text-amber-700'
  };

  return (
    <div className="animate-in slide-in-from-left-4 duration-300">
      <div 
        onClick={() => hasChildren && onToggle(node.id)}
        className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${colors[node.type]} ${hasChildren ? 'cursor-pointer hover:scale-[1.02] shadow-sm' : ''}`}
        style={{ marginLeft: `${depth * 48}px` }}
      >
        <span className="text-2xl">{icons[node.type]}</span>
        <div className="flex-1">
          <div className="font-black uppercase tracking-tight">{node.name}</div>
          <div className="text-[10px] font-bold opacity-60 uppercase tracking-widest">{node.type}</div>
        </div>
        {hasChildren && (
          <span className={`text-xl transition-transform ${isExpanded ? 'rotate-90' : ''}`}>▶</span>
        )}
      </div>
      {isExpanded && hasChildren && (
        <div className="mt-4 space-y-4">
          {node.children.map((child: any) => (
            <TreeNode key={child.id} node={child} expanded={expanded} onToggle={onToggle} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

function CreateWorldView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isForging, setIsForging] = useState(false);
  const [forgedWorld, setForgedWorld] = useState<{ name: string; lore: string } | null>(null);

  const handleForge = async () => {
    setIsForging(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/worlds/forge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          org_id: currentUser.org_id,
          user_id: currentUser.id
        }),
      });
      const data = await response.json();
      setForgedWorld(data);
    } catch (err) {
      console.error(err);
      alert('The forge is too hot! Try again in a moment.');
    } finally {
      setIsForging(false);
    }
  };

  if (forgedWorld) {
    return (
      <div className="max-w-3xl animate-in zoom-in duration-500 bg-white p-12 rounded-[3rem] border border-emerald-100 shadow-2xl">
        <h2 className="text-5xl font-black mb-6 text-emerald-600">The World of {forgedWorld.name} is Born! 🌎✨</h2>
        <div className="prose prose-emerald lg:prose-xl text-slate-700 whitespace-pre-wrap leading-relaxed italic mb-10">
          {forgedWorld.lore}
        </div>
        <div className="flex gap-4">
          <button onClick={() => setView('create-brand')} className="flex-1 py-6 bg-emerald-500 text-white rounded-2xl font-black text-xl shadow-lg hover:bg-emerald-600">START A BRAND HERE ✨</button>
          <button onClick={() => setView('hub')} className="px-8 py-6 bg-slate-100 text-slate-500 rounded-2xl font-bold">BACK TO HUB</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl animate-in slide-in-from-bottom-8 duration-500">
      <h2 className="text-4xl font-black mb-4 text-emerald-600">Forge a New World 🌎</h2>
      <p className="text-slate-500 mb-8">Tell the AI Brand Historian (Gemini) about your world's laws, climate, and history.</p>
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">World Name</label>
          <input 
            type="text" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. The Floating Isles of Arcania" 
            className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-emerald-500 outline-none transition-all text-lg font-medium" 
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">World Laws & Lore</label>
          <textarea 
            rows={6} 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="How does magic work? Who lives here? What is the main conflict?" 
            className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-emerald-500 outline-none transition-all text-lg font-medium" 
          />
        </div>
        <button 
          onClick={handleForge}
          disabled={isForging || !name || !description}
          className={`w-full py-6 rounded-2xl font-black text-xl shadow-lg transition-all hover:-translate-y-1 ${
            isForging ? 'bg-slate-300' : 'bg-emerald-500 hover:bg-emerald-600 text-white'
          }`}
        >
          {isForging ? 'FORGING UNIVERSE...' : 'CREATE UNIVERSE ✨'}
        </button>
      </div>
    </div>
  );
}

function CreateBrandView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  return (
    <div className="max-w-2xl animate-in slide-in-from-bottom-8 duration-500">
      <h2 className="text-4xl font-black mb-4 text-blue-600">Start a New Brand ✨</h2>
      <p className="text-slate-500 mb-8">Connect this brand to a world, or start it as a standalone series.</p>
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">Brand Name</label>
          <input type="text" placeholder="e.g. Galactic Guardians" className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-blue-500 outline-none transition-all text-lg font-medium" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">Link to World (Optional)</label>
          <select className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-blue-500 outline-none transition-all text-lg font-medium">
            <option>Standalone (No World)</option>
            <option>Cosmic Chronicles</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">Brand Description</label>
          <textarea rows={4} placeholder="What is this brand about? Who is the target audience?" className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-blue-500 outline-none transition-all text-lg font-medium" />
        </div>
        <button className="w-full py-6 bg-blue-500 text-white rounded-2xl font-black text-xl shadow-lg hover:bg-blue-600 transition-all hover:-translate-y-1">START BRAND ✨</button>
      </div>
    </div>
  );
}

function CreateCharacterView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brandId, setBrandId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [result, setResult] = useState<any>(null);
  
  const [outfitPrompt, setOutfitPrompt] = useState('');
  const [isGeneratingOutfit, setIsGeneratingOutfit] = useState(false);
  const [previewOutfit, setPreviewOutfit] = useState<any>(null);
  const [isTakingSnapshot, setIsTakingSnapshot] = useState(false);
  const [snapshotResult, setSnapshotResult] = useState<any>(null);
  const [activePose, setActivePose] = useState<string>('idle');

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/characters/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand_id: parseInt(brandId),
          name,
          description,
          user_id: currentUser.id,
          org_id: currentUser.org_id
        }),
      });
      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error(err);
      alert('Could not create character right now.');
    } finally {
      setIsCreating(false);
    }
  };

  const handlePreviewOutfit = async () => {
    if (!outfitPrompt || !result) return;
    setIsGeneratingOutfit(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/characters/preview-outfit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character_id: result.id,
          prompt: outfitPrompt,
          user_id: currentUser.id,
          org_id: currentUser.org_id
        }),
      });
      const data = await response.json();
      setPreviewOutfit(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGeneratingOutfit(false);
    }
  };

  const handleApproveOutfit = async () => {
    if (!previewOutfit) return;
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/outfits/${previewOutfit.id}/approve`, {
        method: 'POST',
      });
      alert('Outfit added to character collection! 👗✨');
      setPreviewOutfit(null);
      setOutfitPrompt('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleTakeSnapshot = async () => {
    const bgPrompt = window.prompt("Where is your hero? (e.g. 'Standing on the crystal mountains')");
    if (!bgPrompt || !result) return;

    setIsTakingSnapshot(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/characters/snapshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character_id: result.id,
          background_prompt: bgPrompt,
          pose: activePose,
          user_id: currentUser.id,
          org_id: currentUser.org_id
        }),
      });
      const data = await response.json();
      setSnapshotResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsTakingSnapshot(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-4xl mx-auto animate-in zoom-in duration-500 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <div className="bg-white p-12 rounded-[3rem] border border-purple-100 shadow-2xl text-center">
          <h2 className="text-4xl font-black mb-6 text-purple-600">{result.name} is here! 🐱✨</h2>
          <div className="aspect-square w-full bg-slate-100 rounded-3xl overflow-hidden border-4 border-purple-200 mb-8 shadow-inner flex items-center justify-center">
             <img src={result.image_url} alt={result.name} className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col gap-4">
            <button onClick={() => setView('hub')} className="w-full py-6 bg-purple-500 text-white rounded-2xl font-black text-xl shadow-lg hover:bg-purple-600">VIEW IN TREE</button>
            <button onClick={() => setResult(null)} className="w-full py-6 bg-slate-100 text-slate-500 rounded-2xl font-bold">CREATE ANOTHER</button>
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="text-2xl font-black text-slate-900 px-4">3D Character View 🎮</h3>
          <CharacterViewer pose={activePose as any} />
          
          <div className="bg-indigo-900 rounded-[2rem] p-8 text-white shadow-xl">
             <h4 className="font-bold mb-6 uppercase tracking-widest text-xs opacity-60">Studio Controls</h4>
             
             {!previewOutfit ? (
               <div className="space-y-8">
                 {/* Pose Selector */}
                 <div className="space-y-3">
                   <label className="text-[10px] font-black uppercase tracking-widest opacity-60 block">Select Character Pose</label>
                   <div className="grid grid-cols-3 gap-2">
                     {['idle', 'heroic', 'stealth', 'victory', 'flying'].map((p) => (
                       <button
                         key={p}
                         onClick={() => setActivePose(p)}
                         className={`py-2 px-3 rounded-lg text-[10px] font-black uppercase transition-all border ${
                           activePose === p 
                            ? 'bg-white text-indigo-900 border-white scale-105' 
                            : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                         }`}
                       >
                         {p}
                       </button>
                     ))}
                   </div>
                 </div>

                 <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
                    <button onClick={handleTakeSnapshot} disabled={isTakingSnapshot} className="p-4 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-sm transition-colors border border-white/10">
                       {isTakingSnapshot ? '📸 ...' : '📸 SNAPSHOT'}
                    </button>
                    <button className="p-4 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-sm transition-colors border border-white/10">⚙️ SETTINGS</button>
                 </div>
                 
                 {snapshotResult && (
                   <div className="mt-4 p-4 bg-indigo-500/20 border border-indigo-500/30 rounded-2xl animate-in slide-in-from-top-2">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black uppercase text-indigo-300">Latest Snapshot 🎞️</span>
                        <button onClick={() => setSnapshotResult(null)} className="text-indigo-300 hover:text-white">✕</button>
                      </div>
                      <img src={snapshotResult.image_url} className="w-full h-32 object-cover rounded-xl shadow-lg border-2 border-indigo-400/50 mb-3" />
                      <button onClick={() => setView('hub')} className="w-full py-2 bg-indigo-400 text-white rounded-lg text-xs font-black uppercase hover:bg-indigo-300 transition-colors">View in Design Library</button>
                   </div>
                 )}

                 <div className="pt-6 border-t border-white/10">
                   <label className="text-[10px] font-black uppercase tracking-widest mb-3 block opacity-60">AI Outfit Generator</label>
                   <div className="flex gap-2">
                     <input 
                       value={outfitPrompt}
                       onChange={(e) => setOutfitPrompt(e.target.value)}
                       placeholder="e.g. A neon cyber suit..." 
                       className="flex-1 bg-white/5 border border-white/10 p-3 rounded-xl outline-none focus:border-indigo-400 text-sm"
                     />
                     <button 
                       onClick={handlePreviewOutfit}
                       disabled={isGeneratingOutfit || !outfitPrompt}
                       className="bg-indigo-500 hover:bg-indigo-400 px-4 rounded-xl font-black text-xs uppercase tracking-tighter disabled:opacity-50"
                     >
                       {isGeneratingOutfit ? '...' : 'GO ✨'}
                     </button>
                   </div>
                 </div>
               </div>
             ) : (
               <div className="animate-in fade-in zoom-in duration-300">
                 <h4 className="text-xl font-black mb-4">New Outfit Preview! 👗</h4>
                 <div className="aspect-square w-full bg-white/5 rounded-2xl overflow-hidden mb-6 border border-white/10">
                    <img src={previewOutfit.image_url} alt="Outfit Preview" className="w-full h-full object-cover" />
                 </div>
                 <div className="flex gap-3">
                   <button onClick={handleApproveOutfit} className="flex-1 py-4 bg-green-500 hover:bg-green-400 rounded-xl font-black text-sm">APPROVE ✅</button>
                   <button onClick={() => setPreviewOutfit(null)} className="px-6 py-4 bg-white/10 hover:bg-white/20 rounded-xl font-black text-sm">REJECT ❌</button>
                 </div>
               </div>
             )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl animate-in slide-in-from-bottom-8 duration-500">
      <h2 className="text-4xl font-black mb-4 text-purple-600">Design a Character 🐱</h2>
      <p className="text-slate-500 mb-8">Create a persistent hero for your brand. Google Imagen 3 will follow your style rules.</p>
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">Which Brand?</label>
          <select 
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-purple-500 outline-none transition-all text-lg font-medium"
          >
            <option value="">Select a Brand...</option>
            <option value="1">Space Cats (Sci-Fi)</option>
            <option value="2">Ninja Hamsters (Action)</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">Character Name</label>
          <input 
            type="text" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Captain Whiskers" 
            className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-purple-500 outline-none transition-all text-lg font-medium" 
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">What do they look like?</label>
          <textarea 
            rows={4} 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe their appearance, outfit, and special items." 
            className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-purple-500 outline-none transition-all text-lg font-medium" 
          />
        </div>
        <button 
          onClick={handleCreate}
          disabled={isCreating || !name || !description || !brandId}
          className={`w-full py-6 rounded-2xl font-black text-xl shadow-lg transition-all hover:-translate-y-1 ${
            isCreating ? 'bg-slate-300' : 'bg-purple-500 hover:bg-purple-600 text-white'
          }`}
        >
          {isCreating ? 'SUMMONING CHARACTER...' : 'CREATE CHARACTER ✨'}
        </button>
      </div>
    </div>
  );
}

function StoryLabView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  const [bookTitle, setBookTitle] = useState('');
  const [worldId, setWorldId] = useState('');
  const [activeBook, setActiveBook] = useState<any>(null);
  const [chapterPrompt, setChapterPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleCreateBook = async () => {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/books/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: bookTitle, world_id: parseInt(worldId), user_id: currentUser.id, org_id: currentUser.org_id }),
    });
    const data = await response.json();
    setActiveBook(data);
  };

  const handleGenerateChapter = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/books/${activeBook.id}/generate-chapter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_id: activeBook.id, prompt: chapterPrompt, user_id: currentUser.id, org_id: currentUser.org_id }),
      });
      const data = await response.json();
      setActiveBook({ ...activeBook, content: { chapters: [...activeBook.content.chapters, data] } });
      setChapterPrompt('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleIllustrate = async (chapterIdx: number) => {
    const prompt = window.prompt("What should the illustration look like? (e.g. 'Captain Whiskers finding the map')");
    if (!prompt) return;

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/books/${activeBook.id}/illustrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_id: activeBook.id, chapter_index: chapterIdx, prompt, user_id: currentUser.id, org_id: currentUser.org_id }),
      });
      const data = await response.json();
      
      const newChapters = [...activeBook.content.chapters];
      newChapters[chapterIdx].illustration_url = data.image_url;
      setActiveBook({ ...activeBook, content: { chapters: newChapters } });
    } catch (err) {
      console.error(err);
    }
  };

  if (activeBook) {
    return (
      <div className="animate-in fade-in duration-500 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <header className="flex justify-between items-center bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
            <h2 className="text-3xl font-black text-indigo-600">{activeBook.title}</h2>
            <button onClick={() => setActiveBook(null)} className="text-slate-400 font-bold hover:text-slate-600 uppercase text-xs tracking-widest">Close Book</button>
          </header>

          <div className="space-y-8">
            {activeBook.content.chapters.map((ch: any, idx: number) => (
              <div key={idx} className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-xl prose lg:prose-xl max-w-none">
                <div className="flex justify-between items-start mb-6">
                  <h3 className="text-slate-900 font-black m-0">{ch.title}</h3>
                  {!ch.illustration_url && (
                    <button 
                      onClick={() => handleIllustrate(idx)}
                      className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-100 transition-colors"
                    >
                      🎨 Add Art
                    </button>
                  )}
                </div>
                
                {ch.illustration_url && (
                  <div className="mb-8 aspect-video rounded-3xl overflow-hidden border-4 border-indigo-50 shadow-inner bg-slate-50">
                    <img src={ch.illustration_url} alt="Illustration" className="w-full h-full object-cover" />
                  </div>
                )}
                
                <div className="text-slate-700 leading-relaxed whitespace-pre-wrap">{ch.text}</div>
              </div>
            ))}
            {isGenerating && (
              <div className="p-10 bg-indigo-50 border-4 border-dashed border-indigo-200 rounded-[2.5rem] text-center italic text-indigo-400 font-medium">
                Claude is writing the next chapter... ✍️
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-slate-900 text-white p-8 rounded-[2rem] shadow-2xl sticky top-8">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">Write Next Chapter</h3>
            <textarea 
              value={chapterPrompt}
              onChange={(e) => setChapterPrompt(e.target.value)}
              placeholder="What happens next? 'The cat finds a secret map...'"
              className="w-full bg-slate-800 border border-slate-700 p-4 rounded-2xl text-white outline-none focus:border-indigo-500 mb-4 h-40"
            />
            <button 
              onClick={handleGenerateChapter}
              disabled={isGenerating || !chapterPrompt}
              className="w-full py-4 bg-indigo-500 hover:bg-indigo-600 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20"
            >
              GENERATE CHAPTER ✨
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl animate-in slide-in-from-bottom-8 duration-500">
      <h2 className="text-4xl font-black mb-4 text-indigo-600">The Story Lab 📖</h2>
      <p className="text-slate-500 mb-8">Write books, comics, or brand bibles. Claude handles the creative prose while keeping your world lore consistent.</p>
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">Book Title</label>
          <input value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} type="text" placeholder="e.g. The First Flight" className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-indigo-500 outline-none transition-all text-lg font-medium" />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">In which World?</label>
          <select value={worldId} onChange={(e) => setWorldId(e.target.value)} className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-indigo-500 outline-none transition-all text-lg font-medium">
            <option value="">Select a World...</option>
            <option value="1">Cosmic Chronicles</option>
          </select>
        </div>
        <button onClick={handleCreateBook} disabled={!bookTitle || !worldId} className="w-full py-6 bg-indigo-500 text-white rounded-2xl font-black text-xl shadow-lg hover:bg-indigo-600 transition-all">OPEN WRITING STUDIO ✨</button>
      </div>
    </div>
  );
}

function QuickDesignView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>(['front']);
  const [costAnalysis, setCostAnalysis] = useState<any>(null);
  const [designIdea, setDesignIdea] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('prompt=')) {
      const params = new URLSearchParams(window.location.search);
      const initialPrompt = params.get('prompt');
      if (initialPrompt) setDesignIdea(initialPrompt);
    }
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/org/${currentUser.org_id}/available-templates`)
      .then(res => res.json())
      .then(data => {
        setAvailableTemplates(Array.isArray(data) ? data : []);
        if (Array.isArray(data) && data.length > 0) setSelectedTemplateId(data[0].id);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, [currentUser]);

  useEffect(() => {
    if (!selectedTemplateId) return;
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/marketplaces/analyze-cost`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_id: selectedTemplateId, selected_areas: selectedAreas })
    })
      .then(res => res.json())
      .then(data => setCostAnalysis(data));
  }, [selectedTemplateId, selectedAreas]);

  const toggleArea = (area: string) => {
    setSelectedAreas(prev => 
      prev.includes(area) ? prev.filter(a => a !== area) : [...prev, area]
    );
  };

  if (isLoading) return <div className="text-center py-20 font-black animate-pulse">Checking connected vendors... 🚚</div>;

  const currentTemplate = availableTemplates.find(t => t.id === selectedTemplateId);

  return (
    <div className="max-w-6xl mx-auto animate-in slide-in-from-bottom-8 duration-500 grid grid-cols-1 lg:grid-cols-2 gap-12">
      <div>
        <h2 className="text-4xl font-black mb-4 text-amber-600">Smart Designer ⚡</h2>
        <p className="text-slate-500 mb-8">DropLab only shows you products your current vendors can fulfill.</p>
        
        <div className="space-y-8">
          <div className="space-y-2">
            <label className="text-xs font-black uppercase tracking-widest text-slate-400">Design Idea</label>
            <input 
              type="text" 
              value={designIdea}
              onChange={(e) => setDesignIdea(e.target.value)}
              placeholder="Describe the design..." 
              className="w-full p-6 rounded-3xl bg-white border border-slate-200 focus:border-amber-500 outline-none transition-all text-lg font-medium" 
            />
          </div>

          <div className="space-y-3">
            <label className="text-xs font-black uppercase tracking-widest text-slate-400">1. Select Fulfillable Product</label>
            <div className="grid grid-cols-1 gap-3">
              {availableTemplates.map(t => (
                <button 
                  key={t.id}
                  onClick={() => setSelectedTemplateId(t.id)}
                  className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                    selectedTemplateId === t.id ? 'border-amber-500 bg-amber-50' : 'border-slate-100 bg-white'
                  }`}
                >
                  <div>
                    <div className="font-black text-slate-900">{t.name}</div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Vendors: {t.vendors.join(', ')}</div>
                  </div>
                  <div className="font-black text-amber-600">${t.base_cost}</div>
                </button>
              ))}
            </div>
          </div>

          {currentTemplate && (
            <div className="space-y-4">
              <label className="text-xs font-black uppercase tracking-widest text-slate-400">2. Placement Zones</label>
              <div className="flex flex-wrap gap-2">
                {currentTemplate.areas.map((area: string) => (
                  <button
                    key={area}
                    onClick={() => toggleArea(area)}
                    className={`px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest border-2 transition-all ${
                      selectedAreas.includes(area) 
                        ? 'bg-slate-900 text-white border-slate-900' 
                        : 'bg-white text-slate-400 border-slate-100 hover:border-slate-300'
                    }`}
                  >
                    {area} {currentTemplate.premium_areas[area] ? `(x${currentTemplate.premium_areas[area]})` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 pt-4">
            <label className="text-xs font-black uppercase tracking-widest text-slate-400">3. Creative Idea</label>
            <input type="text" placeholder="Describe the design..." className="w-full p-6 rounded-3xl bg-white border border-slate-200 focus:border-amber-500 outline-none transition-all text-lg font-medium" />
          </div>

          <button className="w-full py-6 bg-amber-500 text-white rounded-3xl font-black text-xl shadow-lg hover:bg-amber-600 transition-all hover:-translate-y-1">
            GENERATE VENDOR-READY MOCKUP 🎨
          </button>
        </div>
      </div>

      <div className="lg:sticky lg:top-12 h-fit">
        <div className="bg-slate-900 rounded-[3rem] p-10 text-white shadow-2xl border-4 border-slate-800">
          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-500 mb-8">The Business Eye 👁️</h3>
          
          <div className="space-y-6">
            <div className="flex justify-between items-baseline border-b border-white/5 pb-6">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Estimated Production Cost</span>
              <span className="text-5xl font-black">${costAnalysis?.final_base_cost || '0.00'}</span>
            </div>

            <div className="space-y-3">
              {costAnalysis?.premium_notes.map((note: string, i: number) => (
                <div key={i} className="bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl flex items-center gap-3">
                  <span className="text-amber-500">⚠️</span>
                  <p className="text-[10px] font-black uppercase text-amber-200">{note}</p>
                </div>
              ))}
              <div className="bg-blue-500/10 border border-blue-500/20 p-3 rounded-xl flex items-center gap-3">
                <span className="text-blue-500">ℹ️</span>
                <p className="text-[10px] font-black uppercase text-blue-200">Optimized for: {currentTemplate?.vendors.join(' & ')}</p>
              </div>
            </div>

            <div className="pt-6">
               <div className="flex justify-between mb-2">
                 <span className="text-[10px] font-black uppercase text-slate-500">Marketplace Target</span>
                 <span className="text-[10px] font-black uppercase text-white">Etsy</span>
               </div>
               <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                 <div className="h-full bg-green-500 w-[65%]" />
               </div>
               <div className="flex justify-between mt-2">
                 <span className="text-[9px] font-bold text-slate-500 italic">Net Profit Potential: ~$8.50 per unit</span>
               </div>
            </div>
          </div>
        </div>
        
        <div className="mt-8 p-6 bg-amber-50 border border-amber-100 rounded-3xl">
          <h4 className="font-black text-amber-900 text-xs uppercase mb-2">💡 DropLab Tip</h4>
          <p className="text-xs text-amber-700 leading-relaxed">
            Putting your character on the <strong>neck</strong> or <strong>sleeves</strong> requires special printers. 
            DropLab automatically switched your backend to <strong>Printify</strong> to support this design.
          </p>
        </div>
      </div>
    </div>
  );
}

function PersonalizedRadarView({ setView, currentUser }: { setView: (v: string) => void, currentUser: any }) {
  const [trends, setTrends] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isDailyLoading, setIsDailyLoading] = useState(true);

  const fetchDaily = async () => {
    setIsDailyLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/radar/daily?user_id=${currentUser.id}`, { method: 'POST' });
      const data = await response.json();
      // Expecting AI to return a string of JSON we need to parse
      try {
        const parsed = typeof data === 'string' ? JSON.parse(data.replace(/```json\n?|\n?```/g, '')) : data;
        setTrends(parsed.niches || parsed);
      } catch (e) {
        console.error("Failed to parse AI results", data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsDailyLoading(false);
    }
  };

  const handleQuery = async () => {
    if (!query) return;
    setIsSearching(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/radar/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.id, query })
      });
      const data = await response.json();
      try {
        const parsed = typeof data === 'string' ? JSON.parse(data.replace(/```json\n?|\n?```/g, '')) : data;
        setTrends(parsed.niches || parsed);
        setQuery('');
      } catch (e) {
        console.error("Failed to parse AI query results", data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    fetchDaily();
  }, []);

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-700">
      <header className="mb-12 flex justify-between items-end">
        <div>
          <h2 className="text-4xl font-black text-rose-600 mb-4 tracking-tight">Personalized Niche Radar 📡</h2>
          <p className="text-slate-500 font-medium max-w-xl">
            We've scanned the web for ideas that match your age and interests. These are "Low Difficulty" but high demand!
          </p>
        </div>
        <button onClick={fetchDaily} className="p-4 bg-white border border-slate-200 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-all">
          🔄 Refresh Daily
        </button>
      </header>

      {isDailyLoading ? (
        <div className="py-20 text-center space-y-4">
          <div className="w-16 h-16 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="font-black text-rose-500 uppercase tracking-widest animate-pulse">Scanning the market for your interests...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {trends.map((t, i) => (
            <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl hover:shadow-2xl transition-all group flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-6">
                  <span className={`px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                    t.difficulty <= 3 ? 'bg-green-100 text-green-600 border-green-200' :
                    t.difficulty <= 6 ? 'bg-amber-100 text-amber-600 border-amber-200' :
                    'bg-rose-100 text-rose-600 border-rose-200'
                  }`}>
                    Difficulty: {t.difficulty}/10
                  </span>
                  <span className="bg-blue-100 text-blue-600 px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-200">
                    High Demand 🔥
                  </span>
                </div>
                <h3 className="text-2xl font-black mb-2 text-slate-900 group-hover:text-rose-600 transition-colors">{t.niche}</h3>
                <p className="text-slate-500 text-sm leading-relaxed mb-4">{t.why_its_hot}</p>
                <div className="flex flex-wrap gap-2 mb-6">
                  {t.suggested_keywords?.split(',').map((k: string) => (
                    <span key={k} className="text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-lg">#{k.trim()}</span>
                  ))}
                </div>
              </div>
              <div className="space-y-3 pt-6 border-t border-slate-50">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-black text-slate-400 uppercase tracking-widest">Potential Profit</span>
                  <span className="font-black text-green-600">{t.profit_potential}</span>
                </div>
                <button 
                  onClick={() => setView('quick-design')} 
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-rose-600 transition-all shadow-lg"
                >
                  Design This Now →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chat Section */}
      <div className="bg-slate-900 rounded-[3rem] p-10 text-white shadow-2xl">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-rose-500 rounded-2xl flex items-center justify-center text-2xl">💬</div>
          <div>
            <h3 className="text-xl font-black">Deep Dive Research</h3>
            <p className="text-slate-400 text-sm font-medium">Ask specific questions about a niche or product idea.</p>
          </div>
        </div>
        <div className="flex gap-4">
          <input 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQuery()}
            placeholder="e.g. 'Show me trends for dog-themed stickers for 10 year olds'"
            className="flex-1 bg-white/5 border border-white/10 p-5 rounded-2xl text-white outline-none focus:border-rose-500 transition-all"
          />
          <button 
            onClick={handleQuery}
            disabled={isSearching || !query}
            className="px-10 py-5 bg-rose-500 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-rose-400 disabled:opacity-50 transition-all"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Card({ title, desc, icon, color, onClick }: { title: string, desc: string, icon: string, color: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="group bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-2xl hover:border-slate-200 transition-all text-left flex flex-col justify-between aspect-square"
    >
      <div>
        <div className={`w-16 h-16 ${color} rounded-2xl flex items-center justify-center text-3xl mb-6 shadow-lg group-hover:scale-110 transition-transform`}>
          {icon}
        </div>
        <h3 className="text-2xl font-black mb-2">{title}</h3>
        <p className="text-slate-500 leading-relaxed">{desc}</p>
      </div>
      <div className="text-sm font-black text-slate-400 group-hover:text-slate-900 transition-colors uppercase tracking-widest">
        Create →
      </div>
    </button>
  );
}
