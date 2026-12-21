import os
import sys

# Add root project path to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

import anthropic
import google.generativeai as genai
from typing import List, Optional, Dict
from pydantic import BaseModel
from dotenv import load_dotenv
from supabase import create_client, Client
import httpx
import uuid

load_dotenv()

# Configure Clients
anthropic_client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

# Supabase Client
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")  # Use Service Role for backend uploads
supabase_client: Optional[Client] = None
if supabase_url and supabase_key:
    supabase_client = create_client(supabase_url, supabase_key)


class StorageManager:
    BUCKET_NAME = "droplab-assets"

    @staticmethod
    async def upload_image_from_url(url: str, user_id: int, asset_type: str) -> Dict[str, Optional[str]]:
        """Downloads an image from a URL and uploads it to Supabase Storage."""
        file_ext = url.split(".")[-1].split("?")[0]
        if not file_ext or len(file_ext) > 5:
            file_ext = "png"
        storage_path = f"{user_id}/{asset_type}/{uuid.uuid4()}.{file_ext}"

        if not supabase_client:
            return {
                "public_url": url,
                "storage_path": f"local-fallback/{storage_path}",
                "original_url": url,
                "synced": False,
            }

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(url)
                if response.status_code != 200:
                    return {
                        "public_url": url,
                        "storage_path": f"failed-fetch/{storage_path}",
                        "original_url": url,
                        "synced": False,
                    }

                supabase_client.storage.from_(StorageManager.BUCKET_NAME).upload(
                    path=storage_path,
                    file=response.content,
                    file_options={"content-type": response.headers.get("content-type", "image/png")},
                )

                public_url = supabase_client.storage.from_(StorageManager.BUCKET_NAME).get_public_url(storage_path)
                return {
                    "public_url": public_url,
                    "storage_path": storage_path,
                    "original_url": url,
                    "synced": True,
                }
        except Exception as e:
            print(f"Storage upload failed: {e}")
            return {
                "public_url": url,
                "storage_path": f"upload-error/{storage_path}",
                "original_url": url,
                "synced": False,
            }


class AIRequest(BaseModel):
    prompt: str
    user_id: int
    org_id: int
    brand_id: Optional[str] = None  # Identifier for a specific brand/series
    context_type: str = "general"  # "brand", "story", "image", "logo", "character", "outfit", "snapshot", "book_illustration"


class AIOrchestrator:
    def __init__(self):
        self.imagen_model = "imagen-3"
        self.story_model = "claude-3-5-sonnet-20240620"
        self.brand_model = genai.GenerativeModel("gemini-1.5-pro")

    async def get_brand_context(self, brand_id: str) -> str:
        """
        Retrieves the 'Brand Bible' or series history for a specific brand_id.
        In a real app, this would query the DB or a long-running Gemini chat session.
        """
        if not brand_id:
            return ""
        return f"[BRAND CONTEXT FOR {brand_id}]: Maintain consistency with previous character designs and tone."

    async def generate_image(self, request: AIRequest):
        """Uses Google Imagen 3 for visual assets and syncs outputs to permanent Supabase Storage."""
        brand_context = await self.get_brand_context(request.brand_id)
        _full_prompt = f"{brand_context}\n\nTask: Generate an image for: {request.prompt}"

        # NOTE: In production, pull from Google Imagen 3. Mocking here.
        mock_ai_url = "https://placehold.co/512x512.png"

        # Permanent Storage Sync
        storage_result = await StorageManager.upload_image_from_url(
            mock_ai_url,
            request.user_id,
            request.context_type,
        )

        return {
            "image_url": storage_result["public_url"],
            "storage_path": storage_result["storage_path"],
            "original_url": storage_result["original_url"],
            "synced": storage_result["synced"],
            "metadata": "Synced to Supabase" if storage_result["synced"] else "Fallback URL (Supabase env not configured)",
        }

    async def generate_story(self, request: AIRequest):
        """Uses Anthropic Claude 3.5 Sonnet for creative writing."""
        brand_context = await self.get_brand_context(request.brand_id)

        message = anthropic_client.messages.create(
            model=self.story_model,
            max_tokens=2000,
            system=f"You are the Lead Writer for DropLab. {brand_context}",
            messages=[{"role": "user", "content": request.prompt}],
        )
        return {"text": message.content[0].text}

    async def manage_brand_history(self, request: AIRequest):
        """Uses Gemini 1.5 Pro to update or query long-term brand history."""
        response = self.brand_model.generate_content(
            f"Analyze the following brand request within the context of Brand {request.brand_id}:\n{request.prompt}"
        )
        return {"analysis": response.text}

    async def research_market(self, user_context: Dict):
        """Uses Gemini 1.5 Pro with Web Search capabilities to find trends."""
        age = user_context.get("age", "unknown")
        interests = ", ".join(user_context.get("interests", []))
        query = user_context.get("query", "current top trending print-on-demand niches")

        system_instruction = (
            f"You are the DropLab Market Analyst. You are helping a {age} year old creator. "
            f"Their interests are: {interests}. "
            "Your goal is to find low-competition, high-demand niches that are age-appropriate. "
            "Return a JSON list of 5 niches. Each niche should have: "
            "'niche', 'why_its_hot', 'difficulty' (1-10), 'suggested_keywords', and 'profit_potential' (text)."
        )

        mock_prompt = f"Search for: {query}. {system_instruction}"
        response = self.brand_model.generate_content(mock_prompt)

        return {"results": response.text}


orchestrator = AIOrchestrator()
