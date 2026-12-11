from typing import Literal, Optional
from pydantic import BaseModel, Field

RoleType = Literal["admin", "member"]


class MemberCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    color: str = Field(default="#6366f1", description="Hex color for the member")
    role: RoleType = "member"
    pin: str = Field(..., min_length=4, max_length=4, description="4-digit PIN")


class MemberUpdate(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None
    role: Optional[RoleType] = None
    pin: Optional[str] = None


class Member(BaseModel):
    id: str
    name: str
    color: str
    role: RoleType
    pin: str


class LoginRequest(BaseModel):
    member_id: str
    pin: str


class LoginResponse(BaseModel):
    token: str
    member: Member


class AuthUser(BaseModel):
    id: str
    name: str
    color: str
    role: RoleType
