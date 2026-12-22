import httpx
import asyncio
import sys
import os

# Add root project path to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "packages")))

async def run_e2e():
    print("🧪 Starting End-to-End Integration Test...")
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8000", timeout=60.0) as client:
        # 1. Health Check
        print("\n1. Checking API Health...")
        resp = await client.get("/health")
        print(f"Status: {resp.status_code}, Response: {resp.json()}")

        # 2. Seed / Setup Test User (Simulated for Demo)
        # Note: In a real app, this would happen via Auth/Signup.
        # For this test, we'll use a direct DB session to ensure a test user exists if not already there.
        print("\n2. Ensuring Test User exists in Supabase DB...")
        from packages.db import SessionLocal, User, Organization, SubscriptionPlan
        
        with SessionLocal() as db:
            org = db.query(Organization).filter(Organization.name == "E2E Test Org").first()
            if not org:
                plan = db.query(SubscriptionPlan).first()
                org = Organization(name="E2E Test Org", plan_id=plan.id, ai_credit_balance=10)
                db.add(org)
                db.commit()
                db.refresh(org)
            
            user = db.query(User).filter(User.email == "e2e@test.com").first()
            if not user:
                user = User(
                    org_id=org.id,
                    email="e2e@test.com",
                    username="e2etest",
                    role="creator",
                    require_approval=False,
                    is_active=True
                )
                db.add(user)
                db.commit()
                db.refresh(user)
            
            test_user_id = user.id
            test_org_id = org.id
            print(f"✅ Using Test User ID: {test_user_id}, Org ID: {test_org_id}")

        # 3. Generate Logo (Testing full AI + Storage + DB path)
        print("\n3. Testing AI Logo Generation + Storage Sync...")
        payload = {
            "prompt": "A cute robot holding a paintbrush, kid-friendly cartoon style",
            "user_id": test_user_id
        }
        resp = await client.post("/ai/generate-logo", json=payload)
        if resp.status_code == 200:
            data = resp.json()
            print(f"✅ Logo Generated! ID: {data['id']}")
            print(f"🔗 Public URL: {data['image_url']}")
            print(f"📊 Remaining Credits: {data['remaining_credits']}")
        else:
            print(f"❌ Logo Generation Failed: {resp.status_code} - {resp.text}")

        # 4. Verify Asset Storage entry
        print("\n4. Verifying Asset Storage record...")
        resp = await client.get(f"/org/{test_org_id}/assets")
        if resp.status_code == 200:
            assets = resp.json()
            if len(assets) > 0:
                print(f"✅ Found {len(assets)} assets for org. Latest: {assets[0]['public_url']}")
            else:
                print("❌ No assets found in DB.")
        else:
            print(f"❌ Failed to fetch assets: {resp.status_code}")

    print("\n🏁 E2E Test Finished.")

if __name__ == "__main__":
    asyncio.run(run_e2e())
