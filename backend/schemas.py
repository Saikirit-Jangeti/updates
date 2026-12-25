from typing import Any, List, Optional
from pydantic import BaseModel, Field


class AdminSetupUser(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    username: str = Field(..., min_length=2, max_length=60)
    email: Optional[str] = ""
    pin: str = Field(..., min_length=3, max_length=100)
    avatar: str = "👑"
    accentColor: str = "#d96b43"


class InitialMemberInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    username: str = Field(..., min_length=2, max_length=60)
    email: Optional[str] = ""
    pin: str = Field(..., min_length=3, max_length=100)
    avatar: str = "🌙"
    accentColor: str = "#3d5a80"


class SpaceSetupRequest(BaseModel):
    spaceName: str = Field(default="Our Private Circle", max_length=120)
    admin: AdminSetupUser
    initialMembers: List[InitialMemberInput] = []


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1)
    pin: str = Field(..., min_length=1)


class CreateMemberRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    username: str = Field(..., min_length=2, max_length=60)
    email: Optional[str] = ""
    pin: str = Field(..., min_length=3, max_length=100)
    role: str = Field(default="member", pattern="^(admin|member)$")
    avatar: str = "🌸"
    accent_color: str = "#3d5a80"


class UpdateMemberRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = Field(default=None, pattern="^(admin|member)$")
    is_active: Optional[bool] = None
    newPin: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    avatar: Optional[str] = None
    accent_color: Optional[str] = None
    newPin: Optional[str] = None


class SpaceUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)


class DayEntryPayload(BaseModel):
    mood: str = "😊 Happy"
    highlight: str = ""
    tasks: List[Any] = []
    studies: List[Any] = []
    learned: List[Any] = []
    life_notes: str = ""


class ReactionRequest(BaseModel):
    emoji: str = Field(..., min_length=1, max_length=16)


class CommentRequest(BaseModel):
    body: str = Field(..., min_length=1, max_length=2000)


class ConnectedAccountUpsert(BaseModel):
    platform: str = Field(..., min_length=1, max_length=40)
    platform_label: str = ""
    username_or_handle: str = ""
    profile_url: str = ""
    headline_or_notes: str = ""
    stats: Optional[dict] = None
    sync: bool = True


class PrivatePostCreate(BaseModel):
    title: str = Field(default="", max_length=200)
    content: str = Field(..., min_length=1, max_length=10000)
    category: str = Field(default="learning", max_length=40)
    tags: List[str] = []
    visibility: str = Field(default="space", pattern="^(space|self)$")
    internal_only: bool = True
