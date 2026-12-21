from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
import sys
import os
import uuid
from typing import List, Optional

# Add the packages directory to sys.path so we can import our shared db
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../packages")))

from db import Base, engine, get_db, User, Design, Product, Organization, SubscriptionPlan, AICreditTransaction, DesignShare, World, Brand, Character, Outfit, Book, Emote, MarketplaceType, MarketplaceConnection, MarketplaceListing, ResearchLog

# Create the database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="DropLab API")

# Helper to initialize default plans
@app.on_event("startup")
def startup_event():
    db = next(get_db())
    if not db.query(SubscriptionPlan).first():
        plans = [
            SubscriptionPlan(name="Basic", max_seats=2, monthly_ai_credits=50, price_monthly=19.99),
            SubscriptionPlan(name="Pro", max_seats=5, monthly_ai_credits=200, price_monthly=49.99),
            SubscriptionPlan(name="Family", max_seats=10, monthly_ai_credits=500, price_monthly=89.99),
        ]
        db.add_all(plans)
        db.commit()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ImageGenerationRequest(BaseModel):
    prompt: str
    user_id: int

@app.post("/ai/generate-logo")
async def generate_logo(request: ImageGenerationRequest, db: Session = Depends(get_db)):
    # 1. Get user and organization
    user = db.query(User).filter(User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    org = user.organization
    if not org:
        raise HTTPException(status_code=400, detail="User not associated with an organization")

    # 2. Check AI Credits
    CREDIT_COST = 1 # Each generation costs 1 credit
    if org.ai_credit_balance < CREDIT_COST:
        raise HTTPException(
            status_code=402, 
            detail="Not enough AI credits! Ask your parent to top up. 🚀"
        )

    # 3. MOCK AI GENERATION
    mock_image_url = f"https://placehold.co/512x512?text={request.prompt.replace(' ', '+')}"
    
    # 4. Deduct Credits & Record Transaction
    org.ai_credit_balance -= CREDIT_COST
    transaction = AICreditTransaction(
        org_id=org.id,
        user_id=user.id,
        amount=-CREDIT_COST,
        description=f"AI Logo Generation: {request.prompt[:30]}"
    )
    db.add(transaction)

    # 5. Save Design
    new_design = Design(
        user_id=user.id,
        org_id=org.id,
        title=f"Logo: {request.prompt[:20]}...",
        prompt=request.prompt,
        image_url=mock_image_url,
        status="pending_approval" if user.require_approval else "approved"
    )
    
    db.add(new_design)
    db.commit()
    db.refresh(new_design)
    
    return {
        "id": new_design.id,
        "image_url": new_design.image_url,
        "status": new_design.status,
        "remaining_credits": org.ai_credit_balance
    }

@app.get("/")
async def root():
    return {"message": "Welcome to the DropLab API", "status": "online"}

@app.get("/health")
async def health():
    return {"status": "healthy"}

@app.get("/creator/designs")
async def get_designs(db: Session = Depends(get_db)):
    # Placeholder for getting kid-specific designs
    designs = db.query(Design).all()
    return designs

@app.get("/org/{org_id}/credits")
async def get_org_credits(org_id: int, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    transactions = db.query(AICreditTransaction).filter(AICreditTransaction.org_id == org_id).order_by(AICreditTransaction.timestamp.desc()).limit(10).all()
    
    return {
        "balance": org.ai_credit_balance,
        "recent_transactions": transactions
    }

@app.post("/org/{org_id}/top-up")
async def top_up_credits(org_id: int, amount: int, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    org.ai_credit_balance += amount
    transaction = AICreditTransaction(
        org_id=org_id,
        amount=amount,
        description="Parent Top-up"
    )
    db.add(transaction)
    db.commit()
    return {"new_balance": org.ai_credit_balance}

class ShareRequest(BaseModel):
    shared_with_type: str # "friend", "family", "public"
    shared_with_id: Optional[int] = None
    can_download: bool = False
    can_view: bool = True

@app.post("/design/{design_id}/share")
async def share_design(design_id: int, request: ShareRequest, db: Session = Depends(get_db)):
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")
    
    # Check if this share already exists to update it, or create new
    share = db.query(DesignShare).filter(
        DesignShare.design_id == design_id,
        DesignShare.shared_with_type == request.shared_with_type,
        DesignShare.shared_with_id == request.shared_with_id
    ).first()
    
    if share:
        share.can_download = request.can_download
        share.can_view = request.can_view
    else:
        share = DesignShare(
            design_id=design_id,
            shared_with_type=request.shared_with_type,
            shared_with_id=request.shared_with_id,
            can_download=request.can_download,
            can_view=request.can_view
        )
        db.add(share)
    
    db.commit()
    return {"status": "shared", "shared_with": request.shared_with_type}

@app.get("/library/shared")
async def get_shared_library(user_id: int, db: Session = Depends(get_db)):
    # This would eventually include logic to find designs shared with this specific user
    # or shared with 'family' (same org) or 'public'
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Example: Get everything shared with the public OR with this user's family
    shared_designs = db.query(Design).join(DesignShare).filter(
        (DesignShare.shared_with_type == "public") |
        ((DesignShare.shared_with_type == "family") & (Design.org_id == user.org_id))
    ).all()
    
    return shared_designs

@app.patch("/user/{user_id}/permissions")
async def update_user_permissions(user_id: int, require_approval: bool, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.require_approval = require_approval
    db.commit()
    return {"user_id": user_id, "require_approval": user.require_approval}

@app.get("/org/{org_id}/users")
async def get_org_users(org_id: int, db: Session = Depends(get_db)):
    users = db.query(User).filter(User.org_id == org_id).all()
    return users

class WorldCreate(BaseModel):
    name: str
    description: str
    org_id: int
    user_id: int

@app.post("/worlds/forge")
async def forge_world(request: WorldCreate, db: Session = Depends(get_db)):
    # 1. Use Gemini 1.5 Pro to flesh out the world lore
    # We'll use a dynamic import to avoid circular dependencies if needed
    from ai_worker.orchestrator import orchestrator, AIRequest
    
    lore_prompt = f"Flesh out the lore for a new world called '{request.name}'. Base description: {request.description}. Provide a detailed 5-point lore summary suitable for a kid-friendly franchise."
    
    ai_response = await orchestrator.manage_brand_history(
        AIRequest(
            prompt=lore_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            context_type="brand"
        )
    )
    
    # 2. Save to DB
    new_world = World(
        org_id=request.org_id,
        name=request.name,
        description=request.description,
        ai_metadata={"lore_summary": ai_response["analysis"]}
    )
    db.add(new_world)
    db.commit()
    db.refresh(new_world)
    
    return {
        "id": new_world.id,
        "name": new_world.name,
        "lore": new_world.ai_metadata["lore_summary"]
    }

@app.get("/org/{org_id}/tree")
async def get_org_tree(org_id: int, db: Session = Depends(get_db)):
    # Fetch all worlds, brands, characters, and books for this org
    worlds = db.query(World).filter(World.org_id == org_id).all()
    
    # Simple hierarchy builder
    tree = []
    for w in worlds:
        world_node = {
            "id": f"world_{w.id}",
            "type": "world",
            "name": w.name,
            "children": []
        }
        
        for b in w.brands:
            brand_node = {
                "id": f"brand_{b.id}",
                "type": "brand",
                "name": b.name,
                "children": []
            }
            for c in b.characters:
                brand_node["children"].append({
                    "id": f"char_{c.id}",
                    "type": "character",
                    "name": c.name
                })
            world_node["children"].append(brand_node)
            
        for bk in w.books:
            world_node["children"].append({
                "id": f"book_{bk.id}",
                "type": "book",
                "name": bk.title
            })
            
        tree.append(world_node)
        
    return tree

class CharacterCreate(BaseModel):
    brand_id: int
    name: str
    description: str
    user_id: int
    org_id: int

@app.post("/characters/create")
async def create_character(request: CharacterCreate, db: Session = Depends(get_db)):
    # 1. Get Brand Context
    brand = db.query(Brand).filter(Brand.id == request.brand_id).first()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")

    # 2. Use Imagen 3 (via Orchestrator) to generate character
    from ai_worker.orchestrator import orchestrator, AIRequest
    
    # We include brand context so the AI stays consistent
    art_prompt = f"Character design for {request.name}. Description: {request.description}. Style: Follow the brand style for '{brand.name}' ({brand.description})."
    
    ai_response = await orchestrator.generate_image(
        AIRequest(
            prompt=art_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(request.brand_id),
            context_type="image"
        )
    )
    
    # 3. Save to DB
    new_char = Character(
        brand_id=request.brand_id,
        name=request.name,
        description=request.description,
        image_url=ai_response["image_url"],
        ai_metadata={"seed": "static-seed-for-testing"} # In real app, pull from AI response
    )
    db.add(new_char)
    db.commit()
    db.refresh(new_char)
    
    return new_char

class CharacterActionRequest(BaseModel):
    character_id: int
    prompt: str
    user_id: int
    org_id: int

@app.post("/characters/preview-outfit")
async def preview_outfit(request: CharacterActionRequest, db: Session = Depends(get_db)):
    # 1. Use AI to generate an outfit preview
    from ai_worker.orchestrator import orchestrator, AIRequest
    char = db.query(Character).filter(Character.id == request.character_id).first()
    
    art_prompt = f"New outfit for {char.name}: {request.prompt}. Maintain character consistency."
    ai_response = await orchestrator.generate_image(
        AIRequest(prompt=art_prompt, user_id=request.user_id, org_id=request.org_id, context_type="image")
    )
    
    # 2. Create a temporary 'preview' outfit
    preview = Outfit(character_id=request.character_id, name=request.prompt, image_url=ai_response["image_url"], status="preview")
    db.add(preview)
    db.commit()
    db.refresh(preview)
    return preview

@app.post("/outfits/{outfit_id}/approve")
async def approve_outfit(outfit_id: int, db: Session = Depends(get_db)):
    # ... existing approve_outfit ...
    return outfit

class SnapshotRequest(BaseModel):
    character_id: int
    background_prompt: str
    pose: Optional[str] = "idle"
    user_id: int
    org_id: int

@app.post("/characters/snapshot")
async def take_snapshot(request: SnapshotRequest, db: Session = Depends(get_db)):
    # 1. Get Character and World Context
    char = db.query(Character).filter(Character.id == request.character_id).first()
    brand = char.brand
    world = brand.world
    
    # 2. Build Lore-Consistent Scenery Prompt
    lore_context = world.ai_metadata.get("lore_summary", "") if world and world.ai_metadata else ""
    
    final_art_prompt = (
        f"Cinematic high-resolution photograph of the character '{char.name}' ({char.description}). "
        f"Character Pose: In a {request.pose} stance. "
        f"Location: {request.background_prompt}. "
        f"Environment Consistency: Must match the world of '{world.name}' lore ({lore_context}). "
        f"Style: Match brand '{brand.name}' aesthetics."
    )
    
    # 3. Call Imagen 3 (via Orchestrator)
    from ai_worker.orchestrator import orchestrator, AIRequest
    ai_response = await orchestrator.generate_image(
        AIRequest(
            prompt=final_art_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(brand.id),
            context_type="image"
        )
    )
    
    # 4. Save as a New Design (Marketplace Ready)
    new_design = Design(
        user_id=request.user_id,
        org_id=request.org_id,
        brand_id=brand.id,
        title=f"Snapshot: {char.name} in {request.background_prompt}",
        prompt=final_art_prompt,
        image_url=ai_response["image_url"],
        status="pending_approval"
    )
    db.add(new_design)
    db.commit()
    db.refresh(new_design)
    
    return new_design

class BookCreate(BaseModel):
    world_id: Optional[int] = None
    brand_id: Optional[int] = None
    title: str
    user_id: int
    org_id: int

class StoryGenerateRequest(BaseModel):
    book_id: int
    prompt: str
    user_id: int
    org_id: int

@app.post("/books/create")
async def create_book(request: BookCreate, db: Session = Depends(get_db)):
    new_book = Book(
        world_id=request.world_id,
        title=request.title,
        content={"chapters": []}
    )
    db.add(new_book)
    db.commit()
    db.refresh(new_book)
    return new_book

@app.post("/books/{book_id}/generate-chapter")
async def generate_chapter(request: StoryGenerateRequest, db: Session = Depends(get_db)):
    # 1. Get Context (World Lore + Characters)
    book = db.query(Book).filter(Book.id == request.book_id).first()
    world = db.query(World).filter(World.id == book.world_id).first()
    
    # Get all characters in this world to maintain consistency
    characters = db.query(Character).join(Brand).filter(Brand.world_id == world.id).all()
    char_context = "\n".join([f"- {c.name}: {c.description}" for c in characters])

    # 2. Call Claude 3.5 Sonnet (via Orchestrator)
    from ai_worker.orchestrator import orchestrator, AIRequest
    
    context = f"World Lore: {world.description}\n"
    if world.ai_metadata:
        context += f"Detailed Lore: {world.ai_metadata.get('lore_summary', '')}\n"
    context += f"Established Characters: {char_context}\n"
        
    story_prompt = f"Write a new chapter for the book '{book.title}'. Prompt: {request.prompt}. Stay consistent with the world lore and characters."
    
    ai_response = await orchestrator.generate_story(
        AIRequest(
            prompt=story_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(book.id),
            context_type="story"
        )
    )
    
    # 3. Save to Book Content
    new_chapter = {"title": f"Chapter {len(book.content['chapters']) + 1}", "text": ai_response["text"]}
    book.content["chapters"].append(new_chapter)
    
    # Required for JSON mutation in SQLAlchemy
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(book, "content")
    
    db.commit()
    return new_chapter

class IllustrationRequest(BaseModel):
    book_id: int
    chapter_index: int
    prompt: str
    character_id: Optional[int] = None # NEW: Sync specific character
    user_id: int
    org_id: int

@app.post("/books/{book_id}/illustrate")
async def illustrate_chapter(request: IllustrationRequest, db: Session = Depends(get_db)):
    # 1. Gather Deep Context
    book = db.query(Book).filter(Book.id == request.book_id).first()
    world = db.query(World).filter(World.id == book.world_id).first()
    
    # 2. Get Character Context (Global or Specific)
    if request.character_id:
        char = db.query(Character).filter(Character.id == request.character_id).first()
        char_context = f"Main Character of this scene: {char.name} ({char.description}). "
        # Add visual reference if available
        if char.image_url:
            char_context += f"Character Visual Reference: {char.image_url}. "
    else:
        # Fallback to all characters in world
        characters = db.query(Character).join(Brand).filter(Brand.world_id == world.id).all()
        char_context = "Characters in this world: " + ", ".join([f"{c.name} ({c.description})" for c in characters])

    # 3. Call Imagen 3 (via Orchestrator)
    from ai_worker.orchestrator import orchestrator, AIRequest
    
    # We combine World Lore + Character Descriptions + Chapter Content
    chapter_text = book.content["chapters"][request.chapter_index]["text"][:500]
    
    art_prompt = (
        f"High-quality book illustration for the chapter scene. "
        f"World Style: {world.description}. Lore: {world.ai_metadata.get('lore_summary', '')[:200]}. "
        f"Character Sync: {char_context}. "
        f"Scene Context from Chapter: {chapter_text}. "
        f"Action in Illustration: {request.prompt}. "
        f"Style: Match the visual aesthetics of the DropLab Character Studio."
    )
    
    ai_response = await orchestrator.generate_image(
        AIRequest(
            prompt=art_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(book.id),
            context_type="image"
        )
    )
    
    # 3. Save Illustration to the Chapter
    book.content["chapters"][request.chapter_index]["illustration_url"] = ai_response["image_url"]
    
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(book, "content")
    db.commit()
    
    return {"image_url": ai_response["image_url"]}

class MarketplaceConnectRequest(BaseModel):
    org_id: int
    platform: MarketplaceType
    api_config: dict
    settings: Optional[dict] = {}

@app.post("/marketplaces/connect")
async def connect_marketplace(request: MarketplaceConnectRequest, db: Session = Depends(get_db)):
    # 1. Verify Org
    org = db.query(Organization).filter(Organization.id == request.org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
        
    # 2. Mock API Validation (Real app would call Etsy/Amazon OAuth here)
    # For now, we assume the provided api_config is valid
    
    # 3. Create Connection
    new_conn = MarketplaceConnection(
        org_id=request.org_id,
        platform=request.platform,
        api_config=request.api_config,
        settings=request.settings
    )
    db.add(new_conn)
    db.commit()
    db.refresh(new_conn)
    
    return {
        "status": "connected",
        "id": new_conn.id,
        "platform": new_conn.platform.value
    }

@app.get("/org/{org_id}/marketplaces")
async def list_marketplaces(org_id: int, db: Session = Depends(get_db)):
    connections = db.query(MarketplaceConnection).filter(MarketplaceConnection.org_id == org_id).all()
    return connections

class ListingRequest(BaseModel):
    product_id: int
    connection_id: int
    title: str
    description: str
    price: float

@app.post("/marketplaces/list")
async def list_product(request: ListingRequest, db: Session = Depends(get_db)):
    # 1. Get Product and Connection
    product = db.query(Product).filter(Product.id == request.product_id).first()
    conn = db.query(MarketplaceConnection).filter(MarketplaceConnection.id == request.connection_id).first()
    
    if not product or not conn:
        raise HTTPException(status_code=404, detail="Product or Connection not found")
        
    # 2. MOCK EXTERNAL API CALL
    # Here we would call the actual platform's SDK or API
    mock_external_id = f"ext_{uuid.uuid4().hex[:8]}"
    mock_url = f"https://{conn.platform.value}.com/listing/{mock_external_id}"
    
    # 3. Save Listing
    new_listing = MarketplaceListing(
        product_id=request.product_id,
        connection_id=request.connection_id,
        external_id=mock_external_id,
        listing_url=mock_url,
        status="active"
    )
    db.add(new_listing)
    db.commit()
    db.refresh(new_listing)
    
    return {
        "status": "listed",
        "listing_id": new_listing.id,
        "url": new_listing.listing_url
    }

@app.get("/org/{org_id}/available-templates")
async def get_available_templates(org_id: int, db: Session = Depends(get_db)):
    # 1. Get Connected Marketplaces
    conns = db.query(MarketplaceConnection).filter(MarketplaceConnection.org_id == org_id).all()
    connected_platforms = [c.platform.value for c in conns]
    
    # 2. Mock Global Product Catalog (Real app would sync this from Printify/Printful)
    catalog = [
        {
            "id": "tshirt_basic",
            "name": "Classic Cotton T-Shirt",
            "vendors": ["printify", "printful", "amazon_merch"],
            "base_cost": 12.50,
            "areas": ["front", "back"],
            "premium_areas": {}
        },
        {
            "id": "tshirt_premium",
            "name": "Premium All-Over Print",
            "vendors": ["printify"],
            "base_cost": 22.00,
            "areas": ["front", "back", "sleeves", "neck"],
            "premium_areas": {"sleeves": 1.2, "neck": 1.5} # 120% and 150% cost multipliers
        },
        {
            "id": "hardcover_book",
            "name": "Hardcover Storybook",
            "vendors": ["amazon_kdp"],
            "base_cost": 15.00,
            "areas": ["cover", "spine", "pages"],
            "premium_areas": {}
        }
    ]
    
    # 3. Filter by connected vendors
    available = [item for item in catalog if any(v in connected_platforms for v in item["vendors"])]
    return available

class CostAnalysisRequest(BaseModel):
    template_id: str
    selected_areas: List[str]

@app.post("/marketplaces/analyze-cost")
async def analyze_cost(request: CostAnalysisRequest):
    # Mock lookup
    catalog = {
        "tshirt_basic": {"base": 12.50, "multipliers": {}},
        "tshirt_premium": {"base": 22.00, "multipliers": {"sleeves": 1.2, "neck": 1.5}}
    }
    
    item = catalog.get(request.template_id)
    if not item:
        raise HTTPException(status_code=404, detail="Template not found")
        
    total_cost = item["base"]
    notes = []
    
    for area in request.selected_areas:
        multiplier = item["multipliers"].get(area, 1.0)
        if multiplier > 1.0:
            total_cost *= multiplier
            notes.append(f"Premium Area: {area} (+{int((multiplier-1)*100)}% cost)")
            
    return {
        "final_base_cost": round(total_cost, 2),
        "premium_notes": notes
    }

@app.post("/radar/daily")
async def get_daily_radar(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # 1. Check if they've searched today
    now = datetime.utcnow()
    if user.last_research_at:
        # If it's been less than 24 hours, return the cached result
        if (now - user.last_research_at).total_seconds() < 86400:
            last_log = db.query(ResearchLog).filter(
                ResearchLog.user_id == user_id, 
                ResearchLog.query == None
            ).order_by(ResearchLog.timestamp.desc()).first()
            if last_log:
                return last_log.results

    # 2. Trigger AI Research
    from ai_worker.orchestrator import orchestrator
    user_context = {
        "age": user.age or 10,
        "interests": user.interests or ["general design", "t-shirts"],
        "query": "top 5 trending low-competition POD niches today"
    }
    
    ai_response = await orchestrator.research_market(user_context)
    
    # 3. Save to Log and Update User
    new_log = ResearchLog(
        user_id=user_id,
        query=None,
        results=ai_response["results"]
    )
    user.last_research_at = now
    db.add(new_log)
    db.commit()
    
    return ai_response["results"]

class RadarQueryRequest(BaseModel):
    user_id: int
    query: str

@app.post("/radar/query")
async def query_radar(request: RadarQueryRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # 1. Trigger AI Research
    from ai_worker.orchestrator import orchestrator
    user_context = {
        "age": user.age or 10,
        "interests": user.interests or ["general design"],
        "query": request.query
    }
    
    ai_response = await orchestrator.research_market(user_context)
    
    # 2. Save to Log
    new_log = ResearchLog(
        user_id=request.user_id,
        query=request.query,
        results=ai_response["results"]
    )
    db.add(new_log)
    db.commit()
    
    return ai_response["results"]
