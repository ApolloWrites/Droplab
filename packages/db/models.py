from sqlalchemy import Column, Integer, String, ForeignKey, Boolean, DateTime, JSON, Enum, Float
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from .base import Base

class UserRole(enum.Enum):
    ADMIN = "admin"  # Parent / Main Account
    CREATOR = "creator" # Kid / Secondary User

class SubscriptionPlan(Base):
    __tablename__ = "subscription_plans"
    id = Column(Integer, primary_key=True)
    name = Column(String) # Basic, Pro, Family
    max_seats = Column(Integer)
    monthly_ai_credits = Column(Integer)
    price_monthly = Column(Float)

class Organization(Base):
    __tablename__ = "organizations"
    id = Column(Integer, primary_key=True)
    name = Column(String)
    owner_id = Column(Integer, ForeignKey("users.id"))
    plan_id = Column(Integer, ForeignKey("subscription_plans.id"))
    ai_credit_balance = Column(Integer, default=0)
    
    users = relationship("User", back_populates="organization", foreign_keys="User.org_id")
    plan = relationship("SubscriptionPlan")
    brands = relationship("Brand", back_populates="organization")
    worlds = relationship("World", back_populates="organization")

class World(Base):
    __tablename__ = "worlds"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"))
    name = Column(String)
    description = Column(String)
    ai_metadata = Column(JSON) # World-building rules for Gemini
    
    organization = relationship("Organization", back_populates="worlds")
    brands = relationship("Brand", back_populates="world")
    books = relationship("Book", back_populates="world")

class Brand(Base):
    __tablename__ = "brands"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"))
    world_id = Column(Integer, ForeignKey("worlds.id"), nullable=True)
    name = Column(String)
    description = Column(String)
    ai_metadata = Column(JSON) # Character consistency seeds, style rules
    
    organization = relationship("Organization", back_populates="brands")
    world = relationship("World", back_populates="brands")
    characters = relationship("Character", back_populates="brand")
    designs = relationship("Design", back_populates="brand")

class Character(Base):
    __tablename__ = "characters"
    id = Column(Integer, primary_key=True)
    brand_id = Column(Integer, ForeignKey("brands.id"))
    name = Column(String)
    description = Column(String)
    image_url = Column(String)
    ai_metadata = Column(JSON) # Consistency seeds for this specific character
    
    brand = relationship("Brand", back_populates="characters")
    outfits = relationship("Outfit", back_populates="character")
    emotes = relationship("Emote", back_populates="character")

class Outfit(Base):
    __tablename__ = "outfits"
    id = Column(Integer, primary_key=True)
    character_id = Column(Integer, ForeignKey("characters.id"))
    name = Column(String)
    image_url = Column(String)
    status = Column(String, default="preview") # preview, approved
    
    character = relationship("Character", back_populates="outfits")

class Emote(Base):
    __tablename__ = "emotes"
    id = Column(Integer, primary_key=True)
    character_id = Column(Integer, ForeignKey("characters.id"))
    name = Column(String)
    animation_data = Column(JSON) # Mock or real animation metadata
    status = Column(String, default="preview") # preview, approved
    
    character = relationship("Character", back_populates="emotes")

class Book(Base):
    __tablename__ = "books"
    id = Column(Integer, primary_key=True)
    world_id = Column(Integer, ForeignKey("worlds.id"), nullable=True)
    title = Column(String)
    content = Column(JSON) # Chapters/Stories
    
    world = relationship("World", back_populates="books")

class User(Base):

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    org_id = Column(Integer, ForeignKey("organizations.id"))
    email = Column(String, unique=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    full_name = Column(String)
    role = Column(String, default=UserRole.CREATOR.value)
    require_approval = Column(Boolean, default=True)
    is_active = Column(Boolean, default=True)
    
    organization = relationship("Organization", back_populates="users", foreign_keys=[org_id])
    designs = relationship("Design", back_populates="user")

class Design(Base):
    __tablename__ = "designs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    org_id = Column(Integer, ForeignKey("organizations.id"))
    brand_id = Column(Integer, ForeignKey("brands.id"), nullable=True)
    title = Column(String)
    prompt = Column(String)
    image_url = Column(String)
    ai_metadata = Column(JSON)
    status = Column(String, default="pending_approval")
    created_at = Column(DateTime, default=datetime.utcnow)
    
    user = relationship("User", back_populates="designs")
    products = relationship("Product", back_populates="design")
    shared_access = relationship("DesignShare", back_populates="design")

class DesignShare(Base) :
    __tablename__ = "design_shares"
    id = Column(Integer, primary_key=True)
    design_id = Column(Integer, ForeignKey("designs.id"))
    shared_with_type = Column(String) # "friend", "family", "public"
    shared_with_id = Column(Integer, ForeignKey("users.id"), nullable=True) # Specific user if not public
    can_download = Column(Boolean, default=False)
    can_view = Column(Boolean, default=True)
    
    design = relationship("Design", back_populates="shared_access")

class AICreditTransaction(Base):
    __tablename__ = "ai_credit_transactions"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    amount = Column(Integer) # Negative for usage, positive for top-up
    description = Column(String)
    timestamp = Column(DateTime, default=datetime.utcnow)

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    design_id = Column(Integer, ForeignKey("designs.id"))
    product_type = Column(String)
    pod_template_id = Column(String)
    base_cost = Column(Float)
    retail_price = Column(Float)
    
    design = relationship("Design", back_populates="products")

class Group(Base):
    __tablename__ = "groups"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"))
    name = Column(String)
    
    members = relationship("User", secondary="group_members")

class AssetStorage(Base):
    __tablename__ = "asset_storage"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    storage_path = Column(String) # Path in Supabase bucket
    original_url = Column(String, nullable=True) # Source AI URL
    asset_type = Column(String) # "outfit", "book_illustration", "snapshot", "design"
    created_at = Column(DateTime, default=datetime.utcnow)
    
    user = relationship("User")

class AuditLedger(Base):
    __tablename__ = "audit_ledger"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    action_type = Column(String) # "image_gen", "story_gen", "listing_push"
    credit_cost = Column(Integer)
    details = Column(JSON) # Store prompt, parameters, or vendor ID
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    organization = relationship("Organization")
    user = relationship("User")

class AppConfig(Base):
    __tablename__ = "app_configs"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    ui_settings = Column(JSON, default=dict) # Theme, view preferences
    parental_controls = Column(JSON, default=dict) # Scoped approval rules
    adult_mode_enabled = Column(Boolean, default=False)
    
    user = relationship("User")

class GroupMember(Base):
    __tablename__ = "group_members"
    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    group_id = Column(Integer, ForeignKey("groups.id"), primary_key=True)
