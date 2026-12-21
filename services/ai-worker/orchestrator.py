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
supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") # Use Service Role for backend uploads
supabase_client: Optional[Client] = None
if supabase_url and supabase_key:
    supabase_client = create_client(supabase_url, supabase_key)

class StorageManager:
    @staticmethod
    async def upload_image_from_url(url: str, user_id: int, asset_type: str) -> str:
        """Downloads an image from a URL and uploads it to Supabase Storage."""
        if not supabase_client:
            return url # Fallback to original URL if Supabase is not configured
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(url)
                if response.status_code != 200:
                    return url
                
                file_ext = url.split(".")[-1].split("?")[0] or "png"
                file_name = f"{user_id}/{asset_type}/{uuid.uuid4()}.{file_ext}"
                
                # Upload to 'droplab-assets' bucket
                res = supabase_client.storage.from_("droplab-assets").upload(
                    path=file_name,
                    file=response.content,
                    file_options={"content-type": response.headers.get("content-type", "image/png")}
                )
                
                # Get Public URL
                public_url = supabase_client.storage.from_("droplab-assets").get_public_url(file_name)
                return public_url
        except Exception as e:
            print(f"Storage upload failed: {e}")
            return url

class AIRequest(BaseModel):
    prompt: str
    user_id: int
    org_id: int
    brand_id: Optional[str] = None  # Identifier for a specific brand/series
    context_type: str = "general"    # "brand", "story", "image"

class AIOrchestrator:
    def __init__(self):
        self.imagen_model = "imagen-3" # Hypothetical name based on Vertex/GenAI availability
        self.story_model = "claude-3-5-sonnet-20240620"
        self.brand_model = genai.GenerativeModel("gemini-1.5-pro")

    async def get_brand_context(self, brand_id: str) -> str:
        """
        Retrieves the 'Brand Bible' or series history for a specific brand_id.
        In a real app, this would query the DB or a long-running Gemini chat session.
        """
        if not brand_id:
            return ""
        # Mocking retrieval: In production, this pulls from packages/db/models.py (Brand table)
        return f"[BRAND CONTEXT FOR {brand_id}]: Maintain consistency with previous character designs and tone."

    async def generate_image(self, request: AIRequest):
        """Uses Google Imagen 3 for visual assets."""
        brand_context = await self.get_brand_context(request.brand_id)
        full_prompt = f"{brand_context}\n\nTask: Generate an image for: {request.prompt}"
        
        # NOTE: In production, pull from Google Imagen 3. Mocking here.
        mock_ai_url = "https://placehold.co/512x512"
        
        # Permanent Storage Sync
        permanent_url = await StorageManager.upload_image_from_url(
            mock_ai_url, 
            request.user_id, 
            request.context_type
        )
        
        return {"image_url": permanent_url, "metadata": "Synced to Supabase"}

    async def generate_story(self, request: AIRequest):
        """Uses Anthropic Claude 3.5 Sonnet for creative writing."""
        brand_context = await self.get_brand_context(request.brand_id)
        
        message = anthropic_client.messages.create(
            model=self.story_model,
            max_tokens=2000,
            system=f"You are the Lead Writer for DropLab. {brand_context}",
            messages=[{"role": "user", "content": request.prompt}]
        )
        return {"text": message.content[0].text}

    async def manage_brand_history(self, request: AIRequest):
        """Uses Gemini 1.5 Pro to update or query long-term brand history."""
        # Use Gemini's massive context to analyze the entire brand history
        response = self.brand_model.generate_content(
            f"Analyze the following brand request within the context of Brand {request.brand_id}:\n{request.prompt}"
        )
        return {"analysis": response.text}

orchestrator = AIOrchestrator()
