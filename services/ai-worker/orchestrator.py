import os
import sys
import base64
import hashlib
import uuid
import httpx
import anthropic
import google.generativeai as genai
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from dotenv import load_dotenv
from supabase import create_client, Client
from sqlalchemy import text

# Add root project path to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))
from packages.db import engine, SessionLocal, AssetStorage

load_dotenv(override=True)

# Configure Clients
ANTHROPIC_MODEL = "claude-sonnet-5-6"
GEMINI_RESEARCH_MODEL = "gemini-flash-latest"
GEMINI_IMAGE_MODEL = "gemini-nano-banana-3"

anthropic_client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

# Supabase Client
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
supabase_client: Optional[Client] = None
if supabase_url and supabase_key:
    supabase_client = create_client(supabase_url, supabase_key)


def _strip_data_url(b64_or_data_url: str, default_mime: str = "image/jpeg"):
    """Accepts either raw base64 or a data:...;base64,... URI and returns (raw_bytes, mime_type)."""
    mime = default_mime or "image/jpeg"
    raw = b64_or_data_url.strip()
    if raw.startswith("data:") and ";base64," in raw:
        header, payload = raw.split(";base64,", 1)
        mime = header[5:] or mime
        raw = payload
    return base64.b64decode(raw), mime


class StorageManager:
    BUCKET_NAME = "droplab-assets"

    @staticmethod
    async def upload_image_bytes(
        image_bytes: bytes,
        user_id: int,
        asset_type: str,
        mime_type: str = "image/png",
    ) -> Dict[str, Any]:
        """Uploads raw bytes to Supabase Storage."""
        if "png" in mime_type:
            file_ext = "png"
        elif "webp" in mime_type:
            file_ext = "webp"
        else:
            file_ext = "jpg"

        storage_path = f"{user_id}/{asset_type}/{uuid.uuid4()}.{file_ext}"

        if not supabase_client:
            raise Exception("Supabase client not configured for storage uploads")

        try:
            supabase_client.storage.from_(StorageManager.BUCKET_NAME).upload(
                path=storage_path,
                file=image_bytes,
                file_options={"content-type": mime_type},
            )

            public_url = supabase_client.storage.from_(StorageManager.BUCKET_NAME).get_public_url(storage_path)
            return {
                "public_url": public_url,
                "storage_path": storage_path,
                "mime_type": mime_type,
                "size_bytes": len(image_bytes),
            }
        except Exception as e:
            print(f"❌ Storage upload failed: {e}")
            raise


class AIRequest(BaseModel):
    prompt: str
    user_id: int
    org_id: int
    brand_id: Optional[str] = None
    context_type: str = "general"  # "character", "outfit", "logo", "snapshot", "design", "world", "book_illustration"
    use_cache: bool = True
    persist: bool = True
    reference_image_base64: Optional[str] = None
    reference_image_mime_type: Optional[str] = "image/jpeg"
    reference_image_url: Optional[str] = None
    edit_instruction: Optional[str] = None


class AIOrchestrator:
    def __init__(self):
        self.research_model = genai.GenerativeModel(GEMINI_RESEARCH_MODEL)
        self.image_model = genai.GenerativeModel(GEMINI_IMAGE_MODEL)

    def _get_prompt_hash(self, prompt: str) -> str:
        return hashlib.sha256(prompt.strip().lower().encode()).hexdigest()

    async def _check_cache(self, prompt_hash: str) -> Optional[Dict[str, Any]]:
        """Checks AssetStorage for an existing image with the same prompt hash."""
        with SessionLocal() as session:
            cached_asset = (
                session.query(AssetStorage)
                .filter(AssetStorage.metadata_json["prompt_hash"].as_string() == prompt_hash)
                .first()
            )
            if cached_asset:
                return {
                    "image_url": cached_asset.public_url,
                    "storage_path": cached_asset.storage_path,
                    "is_cached": True,
                }
        return None

    async def _load_reference_image(self, request: AIRequest):
        """Returns (bytes, mime_type) if a reference image was provided via base64 or URL."""
        if request.reference_image_base64:
            return _strip_data_url(
                request.reference_image_base64,
                request.reference_image_mime_type or "image/jpeg",
            )
        if request.reference_image_url and request.reference_image_url.startswith("http"):
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.get(request.reference_image_url)
                resp.raise_for_status()
                mime = resp.headers.get("content-type", "image/jpeg").split(";")[0]
                return resp.content, mime
        return None, None

    async def persist_draft_image(
        self,
        image_base64: str,
        mime_type: str,
        user_id: int,
        org_id: int,
        context_type: str,
        prompt: str,
    ) -> Dict[str, Any]:
        """Uploads a user-approved draft image to Supabase Storage and logs AssetStorage."""
        image_bytes, resolved_mime = _strip_data_url(image_base64, mime_type or "image/jpeg")
        upload_result = await StorageManager.upload_image_bytes(
            image_bytes,
            user_id,
            context_type,
            mime_type=resolved_mime,
        )
        prompt_hash = self._get_prompt_hash(prompt)
        with SessionLocal() as session:
            new_asset = AssetStorage(
                user_id=user_id,
                org_id=org_id,
                asset_type=context_type,
                storage_path=upload_result["storage_path"],
                public_url=upload_result["public_url"],
                metadata_json={
                    "prompt": prompt,
                    "prompt_hash": prompt_hash,
                    "model": GEMINI_IMAGE_MODEL,
                    "mime_type": upload_result["mime_type"],
                },
            )
            session.add(new_asset)
            session.commit()

        return {
            "image_url": upload_result["public_url"],
            "storage_path": upload_result["storage_path"],
            "mime_type": upload_result["mime_type"],
            "is_cached": False,
        }

    async def generate_image(self, request: AIRequest, is_adult: bool = False):
        """Uses Google Gemini for visual assets. Supports ephemeral drafts (persist=False) and image-to-image refinement."""
        is_refinement = bool(request.reference_image_base64 or request.reference_image_url)
        prompt_hash = self._get_prompt_hash(request.prompt)

        if request.persist and request.use_cache and not is_refinement:
            cached = await self._check_cache(prompt_hash)
            if cached:
                print(f"🎯 Cache Hit for: {request.prompt[:30]}...")
                return cached

        style_suffix = (
            "Professional, high-quality design, crisp studio lighting, clean composition."
            if is_adult
            else "Kid-friendly, vibrant, professional, high-quality illustration. Avoid any inappropriate content."
        )

        try:
            if is_refinement:
                ref_bytes, ref_mime = await self._load_reference_image(request)
                instruction = request.edit_instruction or request.prompt
                edit_prompt = (
                    f"Edit and refine the attached image based on this request: {instruction}. "
                    f"Keep the core character/design identity consistent unless explicitly asked to change it. "
                    f"Base context: {request.prompt}. {style_suffix}"
                )
                print(f"✨ Refining Draft Image with {GEMINI_IMAGE_MODEL}...")
                contents = [{"mime_type": ref_mime, "data": ref_bytes}, edit_prompt]
                response = self.image_model.generate_content(contents)
            else:
                safe_prompt = f"{request.prompt}. {style_suffix}"
                print(f"🎨 Generating Live Image with {GEMINI_IMAGE_MODEL} (persist={request.persist})...")
                response = self.image_model.generate_content(safe_prompt)

            image_bytes = getattr(response, "image_bytes", None)
            mime_type = "image/png"

            if not image_bytes:
                for candidate in getattr(response, "candidates", []) or []:
                    content = getattr(candidate, "content", None)
                    for part in getattr(content, "parts", []) or []:
                        inline = getattr(part, "inline_data", None)
                        if inline and getattr(inline, "data", None):
                            image_bytes = inline.data
                            mime_type = getattr(inline, "mime_type", None) or "image/png"
                            break
                    if image_bytes:
                        break

            if not image_bytes:
                raise Exception("Model returned no image data for this prompt.")

            # Ephemeral draft path: return base64 directly without touching Supabase Storage or DB
            if not request.persist:
                b64 = base64.b64encode(image_bytes).decode("ascii")
                return {
                    "draft_data_url": f"data:{mime_type};base64,{b64}",
                    "image_base64": b64,
                    "mime_type": mime_type,
                    "is_cached": False,
                }

            upload_result = await StorageManager.upload_image_bytes(
                image_bytes,
                request.user_id,
                request.context_type,
                mime_type=mime_type,
            )

            with SessionLocal() as session:
                new_asset = AssetStorage(
                    user_id=request.user_id,
                    org_id=request.org_id,
                    asset_type=request.context_type,
                    storage_path=upload_result["storage_path"],
                    public_url=upload_result["public_url"],
                    metadata_json={
                        "prompt": request.prompt,
                        "prompt_hash": prompt_hash,
                        "model": GEMINI_IMAGE_MODEL,
                        "mime_type": upload_result["mime_type"],
                    },
                )
                session.add(new_asset)
                session.commit()

            return {
                "image_url": upload_result["public_url"],
                "storage_path": upload_result["storage_path"],
                "is_cached": False,
            }

        except Exception as e:
            print(f"❌ Image Generation Error: {e}")
            if not request.persist:
                return {
                    "draft_data_url": None,
                    "image_base64": None,
                    "mime_type": None,
                    "is_cached": False,
                    "error": str(e),
                }
            return {
                "image_url": "https://placehold.co/512x512.png?text=AI+Generation+Error",
                "storage_path": "error-fallback.png",
                "is_cached": False,
                "error": str(e),
            }

    async def manage_brand_history(self, request: AIRequest, is_adult: bool = False):
        """Uses Gemini Flash to generate rich world lore or brand guidelines."""
        tone = (
            "cinematic, cohesive, and imaginative"
            if is_adult
            else "kid-friendly, upbeat, imaginative, and safe for all ages"
        )
        try:
            prompt = f"{request.prompt}\n\nKeep the tone {tone}. Format cleanly with concise bullet points."
            response = self.research_model.generate_content(prompt)
            return {"analysis": (response.text or "").strip()}
        except Exception as e:
            print(f"❌ Lore Generation Error: {e}")
            return {"analysis": request.prompt, "error": str(e)}

    async def generate_story(self, request: AIRequest, is_adult: bool = False):
        """Uses Anthropic Claude for creative writing with brand consistency."""
        if is_adult:
            system_prompt = (
                "You are the Lead Storyteller for DropLab. "
                "Write professional, engaging stories or descriptions for an adult audience. "
                "Ensure the tone is cinematic and creative. "
                "Maintain high standards of prose."
            )
        else:
            system_prompt = (
                "You are the Lead Storyteller for DropLab. "
                "Write kid-friendly, engaging, and professional stories or descriptions. "
                "Ensure the tone is upbeat and creative. "
                "Strictly avoid any violence, adult themes, or inappropriate language."
            )

        try:
            message = anthropic_client.messages.create(
                model=ANTHROPIC_MODEL,
                max_tokens=2000,
                system=system_prompt,
                messages=[{"role": "user", "content": request.prompt}],
            )
            text_content = ""
            for block in message.content:
                if hasattr(block, "text"):
                    text_content += block.text
                elif hasattr(block, "thinking"):
                    continue
            return {"text": text_content.strip()}
        except Exception as e:
            print(f"❌ Story Generation Error: {e}")
            return {"error": str(e)}

    async def research_market(self, user_context: Dict, is_adult: bool = False):
        """Uses Gemini Flash with Search Grounding to find live trends."""
        query = user_context.get("query", "trending print-on-demand niches for kids 2026")
        try:
            prompt = f"Find 5 high-potential merchandise niches based on: {query}. Provide niche name, difficulty, and keywords."
            if not is_adult:
                prompt = f"Find 5 high-potential, kid-safe merchandise niches based on: {query}. Provide niche name, difficulty, and keywords."

            response = self.research_model.generate_content(
                prompt,
                tools=[{"google_search_retrieval": {}}],
            )
            return {"results": response.text}
        except Exception as e:
            print(f"❌ Research Error: {e}")
            response = self.research_model.generate_content(query)
            return {"results": response.text}


orchestrator = AIOrchestrator()
