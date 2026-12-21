'use client';

import { useState } from 'react';

export default function CreatorDashboard() {
  const [view, setView] = useState('hub'); // hub, create-world, create-brand, quick-design

  return (
    <main className="min-h-screen bg-[#F8FAFC] p-6 lg:p-12 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto">
        {/* Navigation Breadcrumbs */}
        <nav className="mb-8 flex items-center gap-2 text-sm font-bold text-slate-400">
          <button onClick={() => setView('hub')} className="hover:text-blue-600 transition-colors">DROPLAB HUB</button>
          {view !== 'hub' && (
            <>
              <span>/</span>
              <span className="text-blue-600 uppercase">{view.replace('-', ' ')}</span>
            </>
          )}
        </nav>

        {view === 'hub' && <HubView setView={setView} />}
        {view === 'create-world' && <CreateWorldView setView={setView} />}
        {view === 'create-brand' && <CreateBrandView setView={setView} />}
        {view === 'create-character' && <CreateCharacterView setView={setView} />}
        {view === 'story-lab' && <StoryLabView setView={setView} />}
        {view === 'quick-design' && <QuickDesignView setView={setView} />}
      </div>
    </main>
  );
}

function HubView({ setView }: { setView: (v: string) => void }) {
  const [tree, setTree] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch('http://localhost:8000/org/1/tree')
      .then(res => res.json())
      .then(data => {
        setTree(data);
        // Expand everything by default for now
        const initial: Record<string, boolean> = {};
        data.forEach((w: any) => {
          initial[w.id] = true;
          w.children?.forEach((c: any) => {
            initial[c.id] = true;
          });
        });
        setExpanded(initial);
      });
  }, []);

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

function CreateWorldView({ setView }: { setView: (v: string) => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isForging, setIsForging] = useState(false);
  const [forgedWorld, setForgedWorld] = useState<{ name: string; lore: string } | null>(null);

  const handleForge = async () => {
    setIsForging(true);
    try {
      const response = await fetch('http://localhost:8000/worlds/forge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          org_id: 1,
          user_id: 1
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

function CreateBrandView({ setView }: { setView: (v: string) => void }) {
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

function CreateCharacterView({ setView }: { setView: (v: string) => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brandId, setBrandId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const response = await fetch('http://localhost:8000/characters/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand_id: parseInt(brandId),
          name,
          description,
          user_id: 1,
          org_id: 1
        }),
      });
      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error(err);
      alert('The character is being shy! Try again.');
    } finally {
      setIsCreating(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-2xl animate-in zoom-in duration-500 bg-white p-12 rounded-[3rem] border border-purple-100 shadow-2xl text-center">
        <h2 className="text-4xl font-black mb-6 text-purple-600">{result.name} is here! 🐱✨</h2>
        <div className="aspect-square w-64 h-64 mx-auto bg-slate-100 rounded-3xl overflow-hidden border-4 border-purple-200 mb-8 shadow-inner flex items-center justify-center">
           <img src={result.image_url} alt={result.name} className="w-full h-full object-cover" />
        </div>
        <div className="flex gap-4">
          <button onClick={() => setView('hub')} className="flex-1 py-6 bg-purple-500 text-white rounded-2xl font-black text-xl shadow-lg hover:bg-purple-600">VIEW IN TREE</button>
          <button onClick={() => setResult(null)} className="px-8 py-6 bg-slate-100 text-slate-500 rounded-2xl font-bold">CREATE ANOTHER</button>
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

function StoryLabView({ setView }: { setView: (v: string) => void }) {
  const [bookTitle, setBookTitle] = useState('');
  const [worldId, setWorldId] = useState('');
  const [activeBook, setActiveBook] = useState<any>(null);
  const [chapterPrompt, setChapterPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleCreateBook = async () => {
    const response = await fetch('http://localhost:8000/books/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: bookTitle, world_id: parseInt(worldId), user_id: 1, org_id: 1 }),
    });
    const data = await response.json();
    setActiveBook(data);
  };

  const handleGenerateChapter = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch(`http://localhost:8000/books/${activeBook.id}/generate-chapter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_id: activeBook.id, prompt: chapterPrompt, user_id: 1, org_id: 1 }),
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
      const response = await fetch(`http://localhost:8000/books/${activeBook.id}/illustrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_id: activeBook.id, chapter_index: chapterIdx, prompt, user_id: 1, org_id: 1 }),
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

function QuickDesignView({ setView }: { setView: (v: string) => void }) {
  return (
    <div className="max-w-2xl animate-in slide-in-from-bottom-8 duration-500">
      <h2 className="text-4xl font-black mb-4 text-amber-600">Quick Design ⚡</h2>
      <p className="text-slate-500 mb-8">Fast creation for one-off drops. No world-building required.</p>
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-400 uppercase tracking-wider">What's the idea?</label>
          <input type="text" placeholder="A skateboarder made of jelly..." className="w-full p-4 rounded-2xl bg-white border border-slate-200 focus:border-amber-500 outline-none transition-all text-lg font-medium" />
        </div>
        <button className="w-full py-6 bg-amber-500 text-white rounded-2xl font-black text-xl shadow-lg hover:bg-amber-600 transition-all hover:-translate-y-1">GENERATE MOCKUP 🎨</button>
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
