from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime
import sys
import os
import uuid
from typing import List, Optional, Dict, Any

# Add the packages and ai-worker directories to sys.path so imports work reliably
BASE_DIR = os.path.dirname(__file__)
sys.path.append(os.path.abspath(os.path.join(BASE_DIR, "../../packages")))
sys.path.append(os.path.abspath(os.path.join(BASE_DIR, "../ai-worker")))

from db import (
    Base,
    engine,
    get_db,
    IS_SQLITE,
    User,
    Design,
    Product,
    Organization,
    SubscriptionPlan,
    AICreditTransaction,
    DesignShare,
    World,
    Brand,
    Character,
    Outfit,
    Book,
    Emote,
    MarketplaceType,
    MarketplaceConnection,
    MarketplaceListing,
    ResearchLog,
    AuditLedger,
    AssetStorage,
    AppConfig,
)

# Auto-create tables for local SQLite; Supabase Postgres is managed via supabase/migrations/
if IS_SQLITE and os.getenv("SKIP_AUTO_CREATE_TABLES", "false").lower() != "true":
    Base.metadata.create_all(bind=engine)

app = FastAPI(title="DropLab API")

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    print(f"VALIDATION ERROR: {exc.errors()}")
    print(f"BODY: {await request.body()}")
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors(), "body": str(await request.body())},
    )


def _load_orchestrator():
    from orchestrator import orchestrator, AIRequest
    return orchestrator, AIRequest


def _record_asset_storage(
    db: Session,
    org_id: Optional[int],
    user_id: int,
    ai_response: Dict[str, Any],
    asset_type: str,
) -> AssetStorage:
    asset = AssetStorage(
        org_id=org_id,
        user_id=user_id,
        storage_path=ai_response.get("storage_path", ""),
        public_url=ai_response.get("image_url"),
        original_url=ai_response.get("original_url"),
        asset_type=asset_type,
    )
    db.add(asset)
    return asset


def _record_audit(
    db: Session,
    org_id: int,
    user_id: int,
    action_type: str,
    credit_cost: int,
    details: Dict[str, Any],
) -> AuditLedger:
    audit = AuditLedger(
        org_id=org_id,
        user_id=user_id,
        action_type=action_type,
        credit_cost=credit_cost,
        details=details,
    )
    db.add(audit)
    return audit


# Helper to initialize default plans
@app.on_event("startup")
def startup_event():
    db = next(get_db())
    try:
        if not db.query(SubscriptionPlan).first():
            plans = [
                SubscriptionPlan(name="Basic", max_seats=2, monthly_ai_credits=50, price_monthly=19.99),
                SubscriptionPlan(name="Pro", max_seats=5, monthly_ai_credits=200, price_monthly=49.99),
                SubscriptionPlan(name="Family", max_seats=10, monthly_ai_credits=500, price_monthly=89.99),
            ]
            db.add_all(plans)
            db.commit()
    finally:
        db.close()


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
    user = db.query(User).filter(User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    org = user.organization
    if not org:
        raise HTTPException(status_code=400, detail="User not associated with an organization")

    CREDIT_COST = 1
    if org.ai_credit_balance < CREDIT_COST:
        raise HTTPException(
            status_code=402,
            detail="Not enough AI credits! Ask your parent to top up.",
        )

    orchestrator, AIRequest = _load_orchestrator()
    ai_response = await orchestrator.generate_image(
        AIRequest(prompt=request.prompt, user_id=request.user_id, org_id=org.id, context_type="logo"),
        is_adult=True
    )

    org.ai_credit_balance -= CREDIT_COST
    transaction = AICreditTransaction(
        org_id=org.id,
        user_id=user.id,
        amount=-CREDIT_COST,
        description=f"AI Logo Generation: {request.prompt[:30]}",
    )
    db.add(transaction)

    # _record_asset_storage(db, org.id, user.id, ai_response, "logo")
    _record_audit(
        db,
        org.id,
        user.id,
        "image_gen",
        CREDIT_COST,
        {"prompt": request.prompt, "type": "logo", "storage_path": ai_response.get("storage_path")},
    )

    new_design = Design(
        user_id=user.id,
        org_id=org.id,
        title=f"Logo: {request.prompt[:20]}...",
        prompt=request.prompt,
        image_url=ai_response["image_url"],
        status="pending_approval" if user.require_approval else "approved",
    )

    db.add(new_design)
    db.commit()
    db.refresh(new_design)

    return {
        "id": new_design.id,
        "image_url": new_design.image_url,
        "status": new_design.status,
        "remaining_credits": org.ai_credit_balance,
    }


@app.get("/")
async def root():
    return {"message": "Welcome to the DropLab API", "status": "online"}


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.get("/creator/designs")
async def get_designs(db: Session = Depends(get_db)):
    return db.query(Design).all()


@app.get("/org/{org_id}/credits")
async def get_org_credits(org_id: int, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    transactions = (
        db.query(AICreditTransaction)
        .filter(AICreditTransaction.org_id == org_id)
        .order_by(AICreditTransaction.timestamp.desc())
        .limit(10)
        .all()
    )

    return {
        "balance": org.ai_credit_balance,
        "recent_transactions": transactions,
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
        description="Parent Top-up",
    )
    db.add(transaction)
    db.commit()
    return {"new_balance": org.ai_credit_balance}


class ShareRequest(BaseModel):
    shared_with_type: str  # "friend", "family", "public"
    shared_with_id: Optional[int] = None
    can_download: bool = False
    can_view: bool = True


@app.post("/design/{design_id}/approve")
async def approve_design_action(design_id: int, db: Session = Depends(get_db)):
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")
    design.status = "approved"
    db.commit()
    return {"id": design.id, "status": design.status}

@app.post("/design/{design_id}/share")
async def share_design(design_id: int, request: ShareRequest, db: Session = Depends(get_db)):
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")

    share = (
        db.query(DesignShare)
        .filter(
            DesignShare.design_id == design_id,
            DesignShare.shared_with_type == request.shared_with_type,
            DesignShare.shared_with_id == request.shared_with_id,
        )
        .first()
    )

    if share:
        share.can_download = request.can_download
        share.can_view = request.can_view
    else:
        share = DesignShare(
            design_id=design_id,
            shared_with_type=request.shared_with_type,
            shared_with_id=request.shared_with_id,
            can_download=request.can_download,
            can_view=request.can_view,
        )
        db.add(share)

    db.commit()
    return {"status": "shared", "shared_with": request.shared_with_type}


@app.get("/library/shared")
async def get_shared_library(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    shared_designs = (
        db.query(Design)
        .join(DesignShare)
        .filter(
            (DesignShare.shared_with_type == "public")
            | ((DesignShare.shared_with_type == "family") & (Design.org_id == user.org_id))
        )
        .all()
    )

    return shared_designs


@app.patch("/user/{user_id}/permissions")
async def update_user_permissions(user_id: int, require_approval: bool, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.require_approval = require_approval
    db.commit()
    return {"user_id": user_id, "require_approval": user.require_approval}


class UserCreate(BaseModel):
    email: str
    username: str
    full_name: Optional[str] = None
    role: str = "creator"
    require_approval: bool = True
    auth_user_id: Optional[str] = None

@app.get("/auth/profile/{auth_user_id}")
async def get_user_profile_by_auth(auth_user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.auth_user_id == auth_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    org = db.query(Organization).filter(Organization.id == user.org_id).first()
    
    # Explicitly return data to avoid SQLAlchemy state serialization issues
    return {
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "role": user.role,
        "org_id": user.org_id,
        "auth_user_id": user.auth_user_id,
        "organization": {
            "id": org.id,
            "name": org.name,
            "ai_credit_balance": org.ai_credit_balance
        } if org else None
    }

@app.post("/org/{org_id}/users")
async def add_org_user(org_id: int, request: UserCreate, db: Session = Depends(get_db)):
    # Special case for org_id 1 (default org) if it doesn't exist
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        if org_id == 1:
            org = Organization(id=1, name="Default Lab", plan_id=1, ai_credit_balance=1000)
            db.add(org)
            db.commit()
            db.refresh(org)
        else:
            raise HTTPException(status_code=404, detail="Organization not found")

    # Check if user already exists
    existing = db.query(User).filter((User.email == request.email) | (User.username == request.username)).first()
    if existing:
        # If it already exists, update auth_user_id if it was missing
        if not existing.auth_user_id and request.auth_user_id:
            existing.auth_user_id = request.auth_user_id
            db.commit()
            db.refresh(existing)
        return existing

    new_user = User(
        org_id=org_id,
        email=request.email,
        username=request.username,
        full_name=request.full_name,
        role=request.role,
        require_approval=request.require_approval,
        auth_user_id=request.auth_user_id,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Create initial config
    config = AppConfig(user_id=new_user.id, ui_settings={"theme": "light"}, parental_controls={}, adult_mode_enabled=False)
    db.add(config)
    db.commit()
    db.refresh(new_user)
    
    return new_user

@app.patch("/org/{org_id}/settings")
async def update_org_settings(org_id: int, name: str, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    org.name = name
    db.commit()
    return {"id": org.id, "name": org.name}

@app.get("/org/{org_id}/users")
async def get_org_users(org_id: int, db: Session = Depends(get_db)):
    return db.query(User).filter(User.org_id == org_id).all()


class DraftImageRequest(BaseModel):
    prompt: str
    context_type: str = "character"
    user_id: int
    org_id: int
    brand_id: Optional[int] = None
    reference_image_base64: Optional[str] = None
    reference_image_mime_type: Optional[str] = "image/jpeg"
    reference_image_url: Optional[str] = None
    edit_instruction: Optional[str] = None


@app.post("/ai/draft-image")
async def generate_draft_image(request: DraftImageRequest, db: Session = Depends(get_db)):
    """Generates an ephemeral draft image (base64 data URL) without creating any DB entity or uploading to permanent storage."""
    orchestrator, AIRequest = _load_orchestrator()

    final_prompt = request.prompt
    if request.brand_id:
        brand = db.query(Brand).filter(Brand.id == request.brand_id).first()
        if brand:
            final_prompt = f"{request.prompt}. Brand style: '{brand.name}' ({brand.description})."

    ai_response = await orchestrator.generate_image(
        AIRequest(
            prompt=final_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(request.brand_id) if request.brand_id else None,
            context_type=request.context_type,
            use_cache=False,
            persist=False,
            reference_image_base64=request.reference_image_base64,
            reference_image_mime_type=request.reference_image_mime_type,
            reference_image_url=request.reference_image_url,
            edit_instruction=request.edit_instruction,
        ),
        is_adult=True,
    )

    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "image_draft",
        1,
        {
            "prompt": request.prompt,
            "edit_instruction": request.edit_instruction,
            "context_type": request.context_type,
            "refined": bool(request.reference_image_base64 or request.reference_image_url),
        },
    )
    db.commit()

    return {
        "draft_data_url": ai_response.get("draft_data_url"),
        "image_base64": ai_response.get("image_base64"),
        "mime_type": ai_response.get("mime_type"),
        "prompt": request.prompt,
        "error": ai_response.get("error"),
    }


class WorldCreate(BaseModel):
    name: str
    description: str
    org_id: int
    user_id: int
    lore_summary: Optional[str] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"


@app.post("/worlds/draft-lore")
async def draft_world_lore(request: WorldCreate):
    """Generates draft world lore without saving to PostgreSQL."""
    orchestrator, AIRequest = _load_orchestrator()
    lore_prompt = (
        f"Flesh out the lore for a new world called '{request.name}'. "
        f"Base description: {request.description}. "
        f"Provide a detailed 5-point lore summary suitable for a creative franchise."
    )
    ai_response = await orchestrator.manage_brand_history(
        AIRequest(
            prompt=lore_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            context_type="world",
        ),
        is_adult=True,
    )
    return {"lore": ai_response.get("analysis", ""), "error": ai_response.get("error")}


@app.post("/worlds/forge")
async def forge_world(request: WorldCreate, db: Session = Depends(get_db)):
    orchestrator, AIRequest = _load_orchestrator()

    lore_text = request.lore_summary
    if not lore_text:
        lore_prompt = (
            f"Flesh out the lore for a new world called '{request.name}'. "
            f"Base description: {request.description}. "
            f"Provide a detailed 5-point lore summary suitable for a professional franchise."
        )
        ai_response = await orchestrator.manage_brand_history(
            AIRequest(
                prompt=lore_prompt,
                user_id=request.user_id,
                org_id=request.org_id,
                context_type="brand",
            ),
            is_adult=True,
        )
        lore_text = ai_response.get("analysis", request.description)

    metadata: Dict[str, Any] = {"lore_summary": lore_text}
    if request.approved_image_base64:
        persisted = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id,
            org_id=request.org_id,
            context_type="world",
            prompt=f"World concept art for {request.name}: {request.description}",
        )
        metadata["image_url"] = persisted["image_url"]
        metadata["storage_path"] = persisted["storage_path"]

    new_world = World(
        org_id=request.org_id,
        name=request.name,
        description=request.description,
        ai_metadata=metadata,
    )
    db.add(new_world)
    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "world_forge",
        1,
        {"world_name": request.name, "prompt": request.description},
    )
    db.commit()
    db.refresh(new_world)

    return {
        "id": new_world.id,
        "name": new_world.name,
        "description": new_world.description,
        "lore": metadata.get("lore_summary"),
        "image_url": metadata.get("image_url"),
    }


class BrandCreate(BaseModel):
    name: str
    description: str
    world_id: Optional[int] = None
    org_id: int
    user_id: Optional[int] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"


@app.get("/org/{org_id}/brands")
async def get_org_brands(org_id: int, db: Session = Depends(get_db)):
    return db.query(Brand).filter(Brand.org_id == org_id).all()


@app.post("/brands/create")
async def create_brand(request: BrandCreate, db: Session = Depends(get_db)):
    metadata: Dict[str, Any] = {"style_rules": "Match the visual aesthetics described in the brand mission."}
    if request.approved_image_base64:
        orchestrator, _ = _load_orchestrator()
        persisted = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id or 1,
            org_id=request.org_id,
            context_type="logo",
            prompt=f"Brand logo for {request.name}: {request.description}",
        )
        metadata["image_url"] = persisted["image_url"]
        metadata["storage_path"] = persisted["storage_path"]

    new_brand = Brand(
        org_id=request.org_id,
        world_id=request.world_id,
        name=request.name,
        description=request.description,
        ai_metadata=metadata,
    )
    db.add(new_brand)
    db.commit()
    db.refresh(new_brand)
    return new_brand


@app.get("/org/{org_id}/tree")
async def get_org_tree(org_id: int, db: Session = Depends(get_db)):
    # 1. Fetch all top-level entities for this org
    worlds = db.query(World).filter(World.org_id == org_id).all()
    standalone_brands = db.query(Brand).filter(Brand.org_id == org_id, Brand.world_id == None).all()
    standalone_characters = db.query(Character).join(Brand).filter(
        Brand.org_id == org_id,
        Brand.world_id == None,
        Brand.name == "Standalone Heroes",
    ).all()
    standalone_books = db.query(Book).filter(Book.world_id == None).all()
    standalone_designs = db.query(Design).filter(Design.org_id == org_id).order_by(Design.id.desc()).all()

    tree = []

    # --- 1. THE WORLDS BRANCH ---
    for w in worlds:
        w_meta = w.ai_metadata or {}
        world_node = {
            "id": f"world_{w.id}",
            "type": "world",
            "name": w.name,
            "description": w.description,
            "image_url": w_meta.get("image_url"),
            "lore_summary": w_meta.get("lore_summary"),
            "children": [],
        }
        for b in w.brands:
            b_meta = b.ai_metadata or {}
            brand_node = {
                "id": f"brand_{b.id}",
                "type": "brand",
                "name": b.name,
                "description": b.description,
                "image_url": b_meta.get("image_url"),
                "world_id": b.world_id,
                "children": [],
            }
            for c in b.characters:
                brand_node["children"].append({
                    "id": f"char_{c.id}",
                    "type": "character",
                    "name": c.name,
                    "description": c.description,
                    "image_url": c.image_url,
                    "brand_id": c.brand_id,
                })
            world_node["children"].append(brand_node)
        for bk in w.books:
            world_node["children"].append({
                "id": f"book_{bk.id}",
                "type": "book",
                "name": bk.title,
                "world_id": bk.world_id,
                "content": bk.content or {"chapters": []},
            })
        tree.append(world_node)

    # --- 2. THE STANDALONE BRANCH ---
    standalone_node = {
        "id": "standalone_root",
        "type": "world",
        "name": "Standalone Creations",
        "description": "Unique items not tied to a specific world.",
        "children": [],
    }

    # Add Standalone Brands (that aren't the system "Standalone Heroes" bucket)
    for b in standalone_brands:
        if b.name == "Standalone Heroes":
            continue
        b_meta = b.ai_metadata or {}
        brand_node = {
            "id": f"brand_{b.id}",
            "type": "brand",
            "name": b.name,
            "description": b.description,
            "image_url": b_meta.get("image_url"),
            "children": [],
        }
        for c in b.characters:
            brand_node["children"].append({
                "id": f"char_{c.id}",
                "type": "character",
                "name": c.name,
                "description": c.description,
                "image_url": c.image_url,
                "brand_id": c.brand_id,
            })
        standalone_node["children"].append(brand_node)

    # Add Standalone Characters (directly under Standalone root)
    for c in standalone_characters:
        standalone_node["children"].append({
            "id": f"char_{c.id}",
            "type": "character",
            "name": c.name,
            "description": c.description,
            "image_url": c.image_url,
            "brand_id": c.brand_id,
        })

    # Add Standalone Books
    for bk in standalone_books:
        standalone_node["children"].append({
            "id": f"book_{bk.id}",
            "type": "book",
            "name": bk.title,
            "content": bk.content or {"chapters": []},
        })

    # Add Merch / Quick Designs
    for d in standalone_designs:
        standalone_node["children"].append({
            "id": f"design_{d.id}",
            "type": "design",
            "name": d.title,
            "description": d.prompt,
            "image_url": d.image_url,
            "status": d.status,
            "ai_metadata": d.ai_metadata or {},
        })

    if standalone_node["children"]:
        tree.insert(0, standalone_node)

    return tree


class CharacterCreate(BaseModel):
    brand_id: Optional[int] = None
    name: str
    description: str
    user_id: int
    org_id: int
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"
    approved_image_url: Optional[str] = None


@app.post("/characters/create")
async def create_character(request: CharacterCreate, db: Session = Depends(get_db)):
    print(f"DEBUG: create_character request: name={request.name} brand_id={request.brand_id} has_draft={bool(request.approved_image_base64)}")
    effective_brand_id = request.brand_id

    if effective_brand_id is None:
        standalone_brand = db.query(Brand).filter(
            Brand.org_id == request.org_id,
            Brand.name == "Standalone Heroes",
            Brand.world_id == None,
        ).first()

        if not standalone_brand:
            standalone_brand = Brand(
                org_id=request.org_id,
                name="Standalone Heroes",
                description="A home for characters that travel between worlds.",
                ai_metadata={"style_rules": "Diverse and unique styles."},
            )
            db.add(standalone_brand)
            db.commit()
            db.refresh(standalone_brand)

        effective_brand_id = standalone_brand.id

    brand = db.query(Brand).filter(Brand.id == effective_brand_id).first()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")

    orchestrator, AIRequest = _load_orchestrator()
    art_prompt = (
        f"Character design for {request.name}. Description: {request.description}. "
        f"Style: Follow the brand style for '{brand.name}' ({brand.description})."
    )

    if request.approved_image_base64:
        ai_response = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id,
            org_id=request.org_id,
            context_type="character",
            prompt=art_prompt,
        )
    elif request.approved_image_url:
        ai_response = {"image_url": request.approved_image_url, "storage_path": None}
    else:
        ai_response = await orchestrator.generate_image(
            AIRequest(
                prompt=art_prompt,
                user_id=request.user_id,
                org_id=request.org_id,
                brand_id=str(effective_brand_id),
                context_type="character",
            ),
            is_adult=True,
        )

    new_char = Character(
        brand_id=effective_brand_id,
        name=request.name,
        description=request.description,
        image_url=ai_response["image_url"],
        ai_metadata={
            "seed": "static-seed-for-testing",
            **({"ai_error": ai_response["error"]} if ai_response.get("error") else {}),
        },
    )
    db.add(new_char)

    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "character_save",
        0 if request.approved_image_base64 else 1,
        {"prompt": request.description, "type": "character", "name": request.name, "storage_path": ai_response.get("storage_path")},
    )

    db.commit()
    db.refresh(new_char)
    return new_char


class DesignSaveRequest(BaseModel):
    title: str
    prompt: str
    user_id: int
    org_id: int
    brand_id: Optional[int] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"
    approved_image_url: Optional[str] = None
    product_metadata: Optional[Dict[str, Any]] = None


@app.post("/designs/save")
async def save_design(request: DesignSaveRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    orchestrator, AIRequest = _load_orchestrator()
    if request.approved_image_base64:
        ai_response = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id,
            org_id=request.org_id,
            context_type="design",
            prompt=request.prompt,
        )
    elif request.approved_image_url:
        ai_response = {"image_url": request.approved_image_url, "storage_path": None}
    else:
        ai_response = await orchestrator.generate_image(
            AIRequest(
                prompt=request.prompt,
                user_id=request.user_id,
                org_id=request.org_id,
                brand_id=str(request.brand_id) if request.brand_id else None,
                context_type="design",
            ),
            is_adult=True,
        )

    new_design = Design(
        user_id=request.user_id,
        org_id=request.org_id,
        brand_id=request.brand_id,
        title=request.title,
        prompt=request.prompt,
        image_url=ai_response["image_url"],
        ai_metadata=request.product_metadata or {},
        status="pending_approval" if user.require_approval else "approved",
    )
    db.add(new_design)

    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "design_save",
        0 if request.approved_image_base64 else 1,
        {"title": request.title, "prompt": request.prompt, "storage_path": ai_response.get("storage_path")},
    )

    db.commit()
    db.refresh(new_design)
    return new_design


# Pydantic PATCH and DELETE endpoints for editing saved entities anytime
class WorldUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    lore_summary: Optional[str] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"
    user_id: Optional[int] = None


class BrandUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"
    user_id: Optional[int] = None


class CharacterUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"
    image_url: Optional[str] = None
    user_id: Optional[int] = None


class DesignUpdate(BaseModel):
    title: Optional[str] = None
    prompt: Optional[str] = None
    approved_image_base64: Optional[str] = None
    approved_image_mime_type: Optional[str] = "image/jpeg"
    product_metadata: Optional[Dict[str, Any]] = None
    user_id: Optional[int] = None


@app.patch("/worlds/{world_id}")
async def update_world(world_id: int, request: WorldUpdate, db: Session = Depends(get_db)):
    world = db.query(World).filter(World.id == world_id).first()
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    if request.name is not None:
        world.name = request.name
    if request.description is not None:
        world.description = request.description
    meta = dict(world.ai_metadata or {})
    if request.lore_summary is not None:
        meta["lore_summary"] = request.lore_summary
    if request.approved_image_base64:
        orchestrator, _ = _load_orchestrator()
        persisted = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id or 1,
            org_id=world.org_id,
            context_type="world",
            prompt=f"World concept art for {world.name}: {world.description}",
        )
        meta["image_url"] = persisted["image_url"]
    world.ai_metadata = meta
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(world, "ai_metadata")
    db.commit()
    db.refresh(world)
    return world


@app.delete("/worlds/{world_id}")
async def delete_world(world_id: int, db: Session = Depends(get_db)):
    world = db.query(World).filter(World.id == world_id).first()
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    db.query(Brand).filter(Brand.world_id == world_id).update({"world_id": None})
    db.query(Book).filter(Book.world_id == world_id).update({"world_id": None})
    db.delete(world)
    db.commit()
    return {"deleted": True, "id": world_id}


@app.patch("/brands/{brand_id}")
async def update_brand(brand_id: int, request: BrandUpdate, db: Session = Depends(get_db)):
    brand = db.query(Brand).filter(Brand.id == brand_id).first()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    if request.name is not None:
        brand.name = request.name
    if request.description is not None:
        brand.description = request.description
    if request.approved_image_base64:
        orchestrator, _ = _load_orchestrator()
        persisted = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id or 1,
            org_id=brand.org_id,
            context_type="logo",
            prompt=f"Brand logo for {brand.name}: {brand.description}",
        )
        meta = dict(brand.ai_metadata or {})
        meta["image_url"] = persisted["image_url"]
        brand.ai_metadata = meta
        from sqlalchemy.orm.attributes import flag_modified
        flag_modified(brand, "ai_metadata")
    db.commit()
    db.refresh(brand)
    return brand


@app.delete("/brands/{brand_id}")
async def delete_brand(brand_id: int, db: Session = Depends(get_db)):
    brand = db.query(Brand).filter(Brand.id == brand_id).first()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    db.delete(brand)
    db.commit()
    return {"deleted": True, "id": brand_id}


@app.patch("/characters/{char_id}")
async def update_character(char_id: int, request: CharacterUpdate, db: Session = Depends(get_db)):
    char = db.query(Character).filter(Character.id == char_id).first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found")
    if request.name is not None:
        char.name = request.name
    if request.description is not None:
        char.description = request.description
    if request.approved_image_base64:
        orchestrator, _ = _load_orchestrator()
        org_id = char.brand.org_id if char.brand else 1
        persisted = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id or 1,
            org_id=org_id,
            context_type="character",
            prompt=f"Character design for {char.name}: {char.description}",
        )
        char.image_url = persisted["image_url"]
    elif request.image_url is not None:
        char.image_url = request.image_url
    db.commit()
    db.refresh(char)
    return char


@app.delete("/characters/{char_id}")
async def delete_character(char_id: int, db: Session = Depends(get_db)):
    char = db.query(Character).filter(Character.id == char_id).first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found")
    db.query(Outfit).filter(Outfit.character_id == char_id).delete()
    db.query(Emote).filter(Emote.character_id == char_id).delete()
    db.delete(char)
    db.commit()
    return {"deleted": True, "id": char_id}


@app.patch("/designs/{design_id}")
async def update_design(design_id: int, request: DesignUpdate, db: Session = Depends(get_db)):
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")
    if request.title is not None:
        design.title = request.title
    if request.prompt is not None:
        design.prompt = request.prompt
    if request.product_metadata is not None:
        design.ai_metadata = request.product_metadata
        from sqlalchemy.orm.attributes import flag_modified
        flag_modified(design, "ai_metadata")
    if request.approved_image_base64:
        orchestrator, _ = _load_orchestrator()
        persisted = await orchestrator.persist_draft_image(
            image_base64=request.approved_image_base64,
            mime_type=request.approved_image_mime_type or "image/jpeg",
            user_id=request.user_id or design.user_id,
            org_id=design.org_id,
            context_type="design",
            prompt=design.prompt,
        )
        design.image_url = persisted["image_url"]
    db.commit()
    db.refresh(design)
    return design


@app.delete("/designs/{design_id}")
async def delete_design(design_id: int, db: Session = Depends(get_db)):
    design = db.query(Design).filter(Design.id == design_id).first()
    if not design:
        raise HTTPException(status_code=404, detail="Design not found")
    db.delete(design)
    db.commit()
    return {"deleted": True, "id": design_id}


class CharacterActionRequest(BaseModel):
    character_id: int
    prompt: str
    user_id: int
    org_id: int


@app.post("/characters/preview-outfit")
async def preview_outfit(request: CharacterActionRequest, db: Session = Depends(get_db)):
    char = db.query(Character).filter(Character.id == request.character_id).first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found")

    orchestrator, AIRequest = _load_orchestrator()
    art_prompt = f"New outfit for {char.name}: {request.prompt}. Maintain character consistency."
    ai_response = await orchestrator.generate_image(
        AIRequest(prompt=art_prompt, user_id=request.user_id, org_id=request.org_id, context_type="outfit"),
        is_adult=True
    )

    preview = Outfit(
        character_id=request.character_id,
        name=request.prompt,
        image_url=ai_response["image_url"],
        status="preview",
    )
    db.add(preview)

    # _record_asset_storage(db, request.org_id, request.user_id, ai_response, "outfit")
    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "image_gen",
        1,
        {"prompt": request.prompt, "type": "outfit_preview", "character_id": request.character_id, "storage_path": ai_response.get("storage_path")},
    )

    db.commit()
    db.refresh(preview)
    return preview


@app.post("/outfits/{outfit_id}/approve")
async def approve_outfit(outfit_id: int, db: Session = Depends(get_db)):
    outfit = db.query(Outfit).filter(Outfit.id == outfit_id).first()
    if not outfit:
        raise HTTPException(status_code=404, detail="Outfit not found")
    outfit.status = "approved"
    db.commit()
    db.refresh(outfit)
    return outfit


class SnapshotRequest(BaseModel):
    character_id: int
    background_prompt: str
    pose: Optional[str] = "idle"
    user_id: int
    org_id: int


@app.post("/characters/snapshot")
async def take_snapshot(request: SnapshotRequest, db: Session = Depends(get_db)):
    char = db.query(Character).filter(Character.id == request.character_id).first()
    if not char:
        raise HTTPException(status_code=404, detail="Character not found")

    brand = char.brand
    world = brand.world if brand else None
    lore_context = world.ai_metadata.get("lore_summary", "") if world and world.ai_metadata else ""
    world_name = world.name if world else "Standalone Universe"
    brand_name = brand.name if brand else "DropLab Original"

    final_art_prompt = (
        f"Cinematic high-resolution photograph of the character '{char.name}' ({char.description}). "
        f"Character Pose: In a {request.pose} stance. "
        f"Location: {request.background_prompt}. "
        f"Environment Consistency: Must match the world of '{world_name}' lore ({lore_context}). "
        f"Style: Match brand '{brand_name}' aesthetics."
    )

    orchestrator, AIRequest = _load_orchestrator()
    ai_response = await orchestrator.generate_image(
        AIRequest(
            prompt=final_art_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(brand.id) if brand else None,
            context_type="snapshot",
        ),
        is_adult=True
    )

    new_design = Design(
        user_id=request.user_id,
        org_id=request.org_id,
        brand_id=brand.id if brand else None,
        title=f"Snapshot: {char.name} in {request.background_prompt}",
        prompt=final_art_prompt,
        image_url=ai_response["image_url"],
        status="pending_approval",
    )
    db.add(new_design)

    # _record_asset_storage(db, request.org_id, request.user_id, ai_response, "snapshot")
    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "image_gen",
        1,
        {
            "prompt": final_art_prompt,
            "type": "snapshot",
            "character_id": request.character_id,
            "pose": request.pose,
            "storage_path": ai_response.get("storage_path"),
        },
    )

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


class BookDraftChapterRequest(BaseModel):
    book_title: str
    prompt: str
    world_id: Optional[int] = None
    user_id: int
    org_id: int


class BookSaveRequest(BaseModel):
    book_id: Optional[int] = None
    world_id: Optional[int] = None
    title: str
    chapters: List[Dict[str, Any]]
    user_id: int
    org_id: int


@app.post("/books/draft-chapter")
async def draft_chapter(request: BookDraftChapterRequest, db: Session = Depends(get_db)):
    """Drafts a story chapter with Claude without writing to PostgreSQL."""
    world = db.query(World).filter(World.id == request.world_id).first() if request.world_id else None
    characters = db.query(Character).join(Brand).filter(Brand.world_id == world.id).all() if world else []
    char_context = "\n".join([f"- {c.name}: {c.description}" for c in characters])

    orchestrator, AIRequest = _load_orchestrator()
    context = f"World Lore: {world.description}\n" if world else ""
    if world and world.ai_metadata:
        context += f"Detailed Lore: {world.ai_metadata.get('lore_summary', '')}\n"
    if char_context:
        context += f"Established Characters: {char_context}\n"

    story_prompt = (
        f"{context}\n"
        f"Write an engaging, vivid storybook page/chapter for '{request.book_title}'. "
        f"Prompt: {request.prompt}. Keep it crisp (2-4 paragraphs) so it reads nicely on a two-page book spread."
    )
    ai_response = await orchestrator.generate_story(
        AIRequest(
            prompt=story_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            context_type="story",
        ),
        is_adult=True,
    )
    if ai_response.get("error"):
        return {"text": "", "error": ai_response["error"]}
    return {"text": ai_response.get("text", "")}


@app.post("/books/save")
async def save_book(request: BookSaveRequest, db: Session = Depends(get_db)):
    """Creates or updates a Book and uploads any newly approved draft chapter illustrations to Supabase Storage."""
    orchestrator, _ = _load_orchestrator()
    persisted_chapters: List[Dict[str, Any]] = []
    for idx, ch in enumerate(request.chapters):
        chapter_copy = {
            "title": ch.get("title") or f"Page {idx + 1}",
            "text": ch.get("text") or "",
            "illustration_url": ch.get("illustration_url"),
        }
        if ch.get("approved_image_base64"):
            uploaded = await orchestrator.persist_draft_image(
                image_base64=ch["approved_image_base64"],
                mime_type=ch.get("approved_image_mime_type") or "image/jpeg",
                user_id=request.user_id,
                org_id=request.org_id,
                context_type="book_illustration",
                prompt=f"Book illustration for {request.title} - {chapter_copy['title']}",
            )
            chapter_copy["illustration_url"] = uploaded["image_url"]
        persisted_chapters.append(chapter_copy)

    if request.book_id:
        book = db.query(Book).filter(Book.id == request.book_id).first()
        if not book:
            raise HTTPException(status_code=404, detail="Book not found")
        book.title = request.title
        book.world_id = request.world_id
        book.content = {"chapters": persisted_chapters}
        from sqlalchemy.orm.attributes import flag_modified
        flag_modified(book, "content")
    else:
        book = Book(
            world_id=request.world_id,
            title=request.title,
            content={"chapters": persisted_chapters},
        )
        db.add(book)

    db.commit()
    db.refresh(book)
    return book


@app.delete("/books/{book_id}")
async def delete_book(book_id: int, db: Session = Depends(get_db)):
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    db.delete(book)
    db.commit()
    return {"deleted": True, "id": book_id}


@app.post("/books/create")
async def create_book(request: BookCreate, db: Session = Depends(get_db)):
    new_book = Book(
        world_id=request.world_id,
        title=request.title,
        content={"chapters": []},
    )
    db.add(new_book)
    db.commit()
    db.refresh(new_book)
    return new_book


@app.post("/books/{book_id}/generate-chapter")
async def generate_chapter(request: StoryGenerateRequest, db: Session = Depends(get_db)):
    book = db.query(Book).filter(Book.id == request.book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    world = db.query(World).filter(World.id == book.world_id).first()

    characters = db.query(Character).join(Brand).filter(Brand.world_id == world.id).all() if world else []
    char_context = "\n".join([f"- {c.name}: {c.description}" for c in characters])

    orchestrator, AIRequest = _load_orchestrator()

    context = f"World Lore: {world.description}\n" if world else ""
    if world and world.ai_metadata:
        context += f"Detailed Lore: {world.ai_metadata.get('lore_summary', '')}\n"
    context += f"Established Characters: {char_context}\n"

    story_prompt = (
        f"{context}\n"
        f"Write a new chapter for the book '{book.title}'. Prompt: {request.prompt}. "
        f"Stay consistent with the world lore and characters."
    )

    ai_response = await orchestrator.generate_story(
        AIRequest(
            prompt=story_prompt,
            user_id=request.user_id,
            org_id=request.org_id,
            brand_id=str(book.id),
            context_type="story",
        ),
        is_adult=True
    )

    new_chapter = {"title": f"Chapter {len(book.content['chapters']) + 1}", "text": ai_response["text"]}
    book.content["chapters"].append(new_chapter)

    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "story_gen",
        1,
        {"prompt": request.prompt, "type": "chapter", "book_id": request.book_id},
    )

    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(book, "content")

    db.commit()
    return new_chapter


class IllustrationRequest(BaseModel):
    book_id: int
    chapter_index: int
    prompt: str
    character_id: Optional[int] = None
    user_id: int
    org_id: int


@app.post("/books/{book_id}/illustrate")
async def illustrate_chapter(request: IllustrationRequest, db: Session = Depends(get_db)):
    book = db.query(Book).filter(Book.id == request.book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    world = db.query(World).filter(World.id == book.world_id).first()

    if request.character_id:
        char = db.query(Character).filter(Character.id == request.character_id).first()
        if not char:
            raise HTTPException(status_code=404, detail="Character not found")
        char_context = f"Main Character of this scene: {char.name} ({char.description}). "
        if char.image_url:
            char_context += f"Character Visual Reference: {char.image_url}. "
    else:
        characters = db.query(Character).join(Brand).filter(Brand.world_id == world.id).all() if world else []
        char_context = "Characters in this world: " + ", ".join([f"{c.name} ({c.description})" for c in characters])

    orchestrator, AIRequest = _load_orchestrator()
    chapter_text = book.content["chapters"][request.chapter_index]["text"][:500]
    world_desc = world.description if world else "Imaginative storybook universe"
    lore_summary = (world.ai_metadata or {}).get("lore_summary", "")[:200] if world else ""

    art_prompt = (
        f"High-quality book illustration for the chapter scene. "
        f"World Style: {world_desc}. Lore: {lore_summary}. "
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
            context_type="book_illustration",
        ),
        is_adult=True
    )

    book.content["chapters"][request.chapter_index]["illustration_url"] = ai_response["image_url"]

    # _record_asset_storage(db, request.org_id, request.user_id, ai_response, "book_illustration")
    _record_audit(
        db,
        request.org_id,
        request.user_id,
        "image_gen",
        1,
        {
            "prompt": request.prompt,
            "type": "book_illustration",
            "book_id": request.book_id,
            "storage_path": ai_response.get("storage_path"),
        },
    )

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
    org = db.query(Organization).filter(Organization.id == request.org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    new_conn = MarketplaceConnection(
        org_id=request.org_id,
        platform=request.platform,
        api_config=request.api_config,
        settings=request.settings,
    )
    db.add(new_conn)
    db.commit()
    db.refresh(new_conn)

    return {
        "status": "connected",
        "id": new_conn.id,
        "platform": new_conn.platform.value,
    }


@app.get("/org/{org_id}/marketplaces")
async def list_marketplaces(org_id: int, db: Session = Depends(get_db)):
    return db.query(MarketplaceConnection).filter(MarketplaceConnection.org_id == org_id).all()


class ListingRequest(BaseModel):
    product_id: int
    connection_id: int
    title: str
    description: str
    price: float
    user_id: Optional[int] = None


@app.post("/marketplaces/list")
async def list_product(request: ListingRequest, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == request.product_id).first()
    conn = db.query(MarketplaceConnection).filter(MarketplaceConnection.id == request.connection_id).first()

    if not product or not conn:
        raise HTTPException(status_code=404, detail="Product or Connection not found")

    mock_external_id = f"ext_{uuid.uuid4().hex[:8]}"
    mock_url = f"https://{conn.platform.value}.com/listing/{mock_external_id}"

    new_listing = MarketplaceListing(
        product_id=request.product_id,
        connection_id=request.connection_id,
        external_id=mock_external_id,
        listing_url=mock_url,
        status="active",
    )
    db.add(new_listing)

    if request.user_id is not None:
        _record_audit(
            db,
            conn.org_id,
            request.user_id,
            "listing_push",
            0,
            {"platform": conn.platform.value, "product_id": request.product_id, "title": request.title},
        )

    db.commit()
    db.refresh(new_listing)

    return {
        "status": "listed",
        "listing_id": new_listing.id,
        "url": new_listing.listing_url,
    }


@app.get("/org/{org_id}/available-templates")
async def get_available_templates(org_id: int, db: Session = Depends(get_db)):
    conns = db.query(MarketplaceConnection).filter(MarketplaceConnection.org_id == org_id).all()
    connected_platforms = [c.platform.value for c in conns]

    catalog = [
        {
            "id": "tshirt_basic",
            "name": "Classic Cotton T-Shirt",
            "vendors": ["printify", "printful", "amazon_merch"],
            "base_cost": 12.50,
            "areas": ["front", "back"],
            "premium_areas": {},
        },
        {
            "id": "tshirt_premium",
            "name": "Premium All-Over Print",
            "vendors": ["printify"],
            "base_cost": 22.00,
            "areas": ["front", "back", "sleeves", "neck"],
            "premium_areas": {"sleeves": 1.2, "neck": 1.5},
        },
        {
            "id": "hardcover_book",
            "name": "Hardcover Storybook",
            "vendors": ["amazon_kdp"],
            "base_cost": 15.00,
            "areas": ["cover", "spine", "pages"],
            "premium_areas": {},
        },
    ]

    available = [item for item in catalog if any(v in connected_platforms for v in item["vendors"])]
    return available


class CostAnalysisRequest(BaseModel):
    template_id: str
    selected_areas: List[str]


@app.post("/marketplaces/analyze-cost")
async def analyze_cost(request: CostAnalysisRequest):
    catalog = {
        "tshirt_basic": {"base": 12.50, "multipliers": {}},
        "tshirt_premium": {"base": 22.00, "multipliers": {"sleeves": 1.2, "neck": 1.5}},
        "hardcover_book": {"base": 15.00, "multipliers": {}},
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
            notes.append(f"Premium Area: {area} (+{int((multiplier - 1) * 100)}% cost)")

    return {
        "final_base_cost": round(total_cost, 2),
        "premium_notes": notes,
    }


@app.post("/radar/daily")
async def get_daily_radar(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    now = datetime.utcnow()
    if user.last_research_at:
        if (now - user.last_research_at).total_seconds() < 86400:
            last_log = (
                db.query(ResearchLog)
                .filter(ResearchLog.user_id == user_id, ResearchLog.query == None)  # noqa: E711
                .order_by(ResearchLog.timestamp.desc())
                .first()
            )
            if last_log:
                return last_log.results

    orchestrator, _ = _load_orchestrator()
    user_context = {
        "age": user.age or 10,
        "interests": user.interests or ["general design", "t-shirts"],
        "query": "top 5 trending low-competition POD niches today",
    }

    ai_response = await orchestrator.research_market(user_context, is_adult=True)

    new_log = ResearchLog(
        user_id=user_id,
        query=None,
        results=ai_response["results"],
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

    orchestrator, _ = _load_orchestrator()
    user_context = {
        "age": user.age or 10,
        "interests": user.interests or ["general design"],
        "query": request.query,
    }

    ai_response = await orchestrator.research_market(user_context, is_adult=True)

    new_log = ResearchLog(
        user_id=request.user_id,
        query=request.query,
        results=ai_response["results"],
    )
    db.add(new_log)
    db.commit()

    return ai_response["results"]


@app.get("/org/{org_id}/audit-ledger")
async def get_audit_ledger(org_id: int, db: Session = Depends(get_db)):
    return (
        db.query(AuditLedger)
        .filter(AuditLedger.org_id == org_id)
        .order_by(AuditLedger.timestamp.desc())
        .limit(100)
        .all()
    )


@app.get("/org/{org_id}/assets")
async def get_org_assets(org_id: int, db: Session = Depends(get_db)):
    return (
        db.query(AssetStorage)
        .filter(AssetStorage.org_id == org_id)
        .order_by(AssetStorage.created_at.desc())
        .limit(100)
        .all()
    )


@app.get("/user/{user_id}/config")
async def get_user_config(user_id: int, db: Session = Depends(get_db)):
    config = db.query(AppConfig).filter(AppConfig.user_id == user_id).first()
    if not config:
        config = AppConfig(user_id=user_id, ui_settings={"theme": "light"}, parental_controls={}, adult_mode_enabled=False)
        db.add(config)
        db.commit()
        db.refresh(config)
    return config


class AppConfigUpdate(BaseModel):
    ui_settings: Optional[Dict[str, Any]] = None
    parental_controls: Optional[Dict[str, Any]] = None
    adult_mode_enabled: Optional[bool] = None


@app.patch("/user/{user_id}")
async def update_user_details(user_id: int, username: Optional[str] = None, email: Optional[str] = None, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if username:
        user.username = username
    if email:
        user.email = email
    db.commit()
    db.refresh(user)
    return user

@app.patch("/user/{user_id}/config")
async def update_user_config(user_id: int, request: AppConfigUpdate, db: Session = Depends(get_db)):
    config = db.query(AppConfig).filter(AppConfig.user_id == user_id).first()
    if not config:
        config = AppConfig(user_id=user_id, ui_settings={"theme": "light"}, parental_controls={}, adult_mode_enabled=False)
        db.add(config)

    if request.ui_settings is not None:
        config.ui_settings = request.ui_settings
    if request.parental_controls is not None:
        config.parental_controls = request.parental_controls
    if request.adult_mode_enabled is not None:
        config.adult_mode_enabled = request.adult_mode_enabled

    db.commit()
    db.refresh(config)
    return config
