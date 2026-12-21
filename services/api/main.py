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

from db import Base, engine, get_db, User, Design, Product, Organization, SubscriptionPlan, AICreditTransaction, DesignShare, World, Brand, Character, Outfit, Book, Emote, MarketplaceType, MarketplaceConnection, MarketplaceListing, ResearchLog, AuditLedger, AssetStorage, AppConfig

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
    from ai_worker.orchestrator import orchestrator, AIRequest
    ai_response = await orchestrator.generate_image(
        AIRequest(prompt=request.prompt, user_id=request.user_id, org_id=org.id, context_type="logo")
    )
    
    # 4. Deduct Credits & Record Transaction
    org.ai_credit_balance -= CREDIT_COST
    transaction = AICreditTransaction(
        org_id=org.id,
        user_id=user.id,
        amount=-CREDIT_COST,
        description=f"AI Logo Generation: {request.prompt[:30]}"
    )
    db.add(transaction)

    # 4b. Record to Audit Ledger (Hardened)
    audit = AuditLedger(
        org_id=org.id,
        user_id=user.id,
        action_type="image_gen",
        credit_cost=CREDIT_COST,
        details={"prompt": request.prompt, "type": "logo"}
    )
    db.add(audit)

    # 5. Save Design
    new_design = Design(
        user_id=user.id,
        org_id=org.id,
        title=f"Logo: {request.prompt[:20]}...",
        prompt=request.prompt,
        image_url=ai_response["image_url"],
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
    
    # 3b. Audit Record
    audit = AuditLedger(
        org_id=request.org_id,
        user_id=request.user_id,
        action_type="image_gen",
        credit_cost=1,
        details={"prompt": request.description, "type": "character", "name": request.name}
    )
    db.add(audit)
    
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
    
    # 2b. Audit Record
    audit = AuditLedger(
        org_id=request.org_id,
        user_id=request.user_id,
        action_type="image_gen",
        credit_cost=1,
        details={"prompt": request.prompt, "type": "outfit_preview", "character_id": request.character_id}
    )
    db.add(audit)
    
    db.commit()
    db.refresh(preview)
    return preview

@app.post("/outfits/{outfit_id}/approve")
async def approve_outfit(outfit_id: int, db: Session = Depends(get_db)):
    outfit = db.query(Outfit).filter(Outfit.id == outfit_id).first()
    outfit.status = "approved"
    db.commit()
    return outfit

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
    user_id: int
    org_id: int

@app.post("/books/{book_id}/illustrate")
async def illustrate_chapter(request: IllustrationRequest, db: Session = Depends(get_db)):
    # 1. Gather Deep Context
    book = db.query(Book).filter(Book.id == request.book_id).first()
    world = db.query(World).filter(World.id == book.world_id).first()
    
    # Get all characters in this world to maintain consistency
    characters = db.query(Character).join(Brand).filter(Brand.world_id == world.id).all()
    char_context = "\n".join([f"- {c.name}: {c.description}" for c in characters])

    # 2. Call Imagen 3 (via Orchestrator)
    from ai_worker.orchestrator import orchestrator, AIRequest
    
    # We combine World Lore + Character Descriptions + Chapter Content
    chapter_text = book.content["chapters"][request.chapter_index]["text"][:500]
    
    art_prompt = (
        f"Book Illustration for '{book.title}'.\n"
        f"World Lore: {world.description}\n"
        f"Characters in this world: {char_context}\n"
        f"Scene Context: {chapter_text}\n"
        f"User Prompt: {request.prompt}"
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
    
    # 3b. Audit Record
    audit = AuditLedger(
        org_id=request.org_id,
        user_id=request.user_id,
        action_type="image_gen",
        credit_cost=1,
        details={"prompt": request.prompt, "type": "book_illustration", "book_id": request.book_id}
    )
    db.add(audit)

    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(book, "content")
    db.commit()
    
    return {"image_url": ai_response["image_url"]}

@app.get("/org/{org_id}/audit-ledger")
async def get_audit_ledger(org_id: int, db: Session = Depends(get_db)):
    logs = db.query(AuditLedger).filter(AuditLedger.org_id == org_id).order_by(AuditLedger.timestamp.desc()).limit(100).all()
    return logs

@app.get("/user/{user_id}/config")
async def get_user_config(user_id: int, db: Session = Depends(get_db)):
    config = db.query(AppConfig).filter(AppConfig.user_id == user_id).first()
    if not config:
        config = AppConfig(user_id=user_id, ui_settings={"theme": "light"}, adult_mode_enabled=False)
        db.add(config)
        db.commit()
        db.refresh(config)
    return config
