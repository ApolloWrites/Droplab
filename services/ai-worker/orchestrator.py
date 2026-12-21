import os
import sys

# Add root project path to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

import anthropic
import google.generativeai as genai
from typing import List, Optional, Dict
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

# Configure Clients
anthropic_client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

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
        
        # NOTE: Imagen 3 API via google-generativeai is currently in private preview or Vertex AI.
        # We'll use the standard generative model placeholder for now.
        response = self.brand_model.generate_content(full_prompt)
        return {"image_url": "https://placehold.co/512x512", "metadata": response.text}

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

        # In a real implementation with search enabled:
        # response = self.brand_model.generate_content(
        #     f"Search the web for: {query}. {system_instruction}",
        #     tools=[{"google_search_retrieval": {}}] # Standard Gemini tool syntax
        # )
        
        # MOCK for now since we don't have active search tools in this environment
        mock_prompt = f"Search for: {query}. {system_instruction}"
        response = self.brand_model.generate_content(mock_prompt)
        
        return {"results": response.text}

orchestrator = AIOrchestrator()
