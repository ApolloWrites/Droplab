from dotenv import load_dotenv
import os
import sys
import asyncio
from sqlalchemy import text
from supabase import create_client, Client
import anthropic
import google.generativeai as genai

# Load env before anything else
load_dotenv(override=True)

# Add packages to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "packages")))
from db import engine, SessionLocal, SubscriptionPlan

async def smoke_check():
    print("🚀 Starting DropLab Smoke Check...")
    
    # 1. Database Connection
    print("\n1. Testing Supabase PostgreSQL Connection...")
    try:
        with engine.connect() as conn:
            result = conn.execute(text("SELECT current_database(), version();"))
            db_name, version = result.fetchone()
            print(f"✅ Connected to: {db_name}")
            print(f"📊 PostgreSQL Version: {version[:50]}...")
            
            # Check for table existence and offer to create
            from packages.db import Base
            with SessionLocal() as session:
                try:
                    plans = session.query(SubscriptionPlan).all()
                    print(f"✅ Found {len(plans)} subscription plans in DB.")
                except Exception as table_err:
                    session.rollback() # Rollback the failed select
                    print(f"⚠️ Tables missing or error: {table_err}")
                    print("🔧 Attempting to create all tables from SQLAlchemy models...")
                    Base.metadata.create_all(bind=engine)
                    print("✅ Tables created successfully.")
                    
                    # Seed basic plans if empty
                    try:
                        if session.query(SubscriptionPlan).count() == 0:
                            print("🌱 Seeding subscription plans...")
                            free_plan = SubscriptionPlan(name="Free", max_seats=1, monthly_ai_credits=50, price_monthly=0.0)
                            pro_plan = SubscriptionPlan(name="Pro", max_seats=5, monthly_ai_credits=500, price_monthly=29.99)
                            session.add_all([free_plan, pro_plan])
                            session.commit()
                            print("✅ Seeding complete.")
                    except Exception as seed_err:
                        session.rollback()
                        print(f"❌ Seeding failed: {seed_err}")
    except Exception as e:
        print(f"❌ Database Connection Failed: {e}")

    # 2. Supabase Storage
    print("\n2. Testing Supabase Storage Authentication...")
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if supabase_url and supabase_key:
        try:
            supabase_client: Client = create_client(supabase_url, supabase_key)
            buckets = supabase_client.storage.list_buckets()
            bucket_names = [b.name for b in buckets]
            if "droplab-assets" in bucket_names:
                print("✅ 'droplab-assets' bucket found and accessible.")
            else:
                print(f"⚠️ 'droplab-assets' bucket not found. Available: {bucket_names}")
                print("🔧 Attempting to create 'droplab-assets' bucket...")
                try:
                    supabase_client.storage.create_bucket("droplab-assets", options={"public": True})
                    print("✅ 'droplab-assets' bucket created successfully.")
                except Exception as e:
                    print(f"❌ Failed to create bucket: {e}")
        except Exception as e:
            print(f"❌ Supabase Storage Auth Failed: {e}")
    else:
        print("⏭️ Skipping Storage check (keys missing).")

    # 3. Anthropic Claude
    print("\n3. Testing Anthropic Claude API...")
    anthropic_key = os.getenv("ANTHROPIC_API_KEY")
    if anthropic_key:
        try:
            client = anthropic.Anthropic(api_key=anthropic_key)
            # Try verified Dec 2026 model
            model_name = "claude-sonnet-5-6"
            try:
                message = client.messages.create(
                    model=model_name,
                    max_tokens=10,
                    messages=[{"role": "user", "content": "Say hello!"}]
                )
                print(f"✅ Claude ({model_name}) responded: {message.content[0].text.strip()}")
            except Exception as e:
                print(f"❌ Anthropic API Failed for {model_name}: {e}")
        except Exception as e:
            print(f"❌ Anthropic Client Initialization Failed: {e}")
    else:
        print("⏭️ Skipping Anthropic check (key missing).")

    # 4. Google Gemini / Imagen
    print("\n4. Testing Google GenAI API...")
    google_key = os.getenv("GOOGLE_API_KEY")
    if google_key:
        try:
            # Use specified model for research
            model_name = "gemini-flash-latest"
            genai.configure(api_key=google_key)
            model = genai.GenerativeModel(model_name)
            response = model.generate_content("Say hello!")
            print(f"✅ Gemini ({model_name}) responded: {response.text.strip()}")
            
            # Update for Image generation model preference
            print(f"ℹ️ Preferred Image Model: gemini-nano-banana-3")
            print("ℹ️ Note: Image generation check requires a generation request which costs credits.")
        except Exception as e:
            print(f"❌ Google GenAI API Failed: {e}")
    else:
        print("⏭️ Skipping Google check (key missing).")

    print("\n🏁 Smoke Check Finished.")

if __name__ == "__main__":
    asyncio.run(smoke_check())
