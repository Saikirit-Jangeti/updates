import json
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session

from auth import create_access_token, decode_access_token, get_current_user, hash_secret, require_admin, verify_secret
from database import Base, DATA_DIR, IS_SQLITE, engine, get_db
from models import (
    Comment,
    ConnectedAccount,
    Entry,
    MediaItem,
    PrivatePost,
    PrivatePostComment,
    PrivatePostReaction,
    Reaction,
    Space,
    User,
)
from schemas import (
    CommentRequest,
    ConnectedAccountUpsert,
    CreateMemberRequest,
    DayEntryPayload,
    LoginRequest,
    PrivatePostCreate,
    ProfileUpdateRequest,
    ReactionRequest,
    SpaceSetupRequest,
    SpaceUpdateRequest,
    UpdateMemberRequest,
)
from services.external_sync import build_default_profile_url, sync_platform_account
from services.supabase_storage import (
    delete_object as supabase_delete_object,
    download_bytes as supabase_download_bytes,
    is_supabase_storage_enabled,
    upload_bytes as supabase_upload_bytes,
)

Base.metadata.create_all(bind=engine)

UPLOADS_DIR = DATA_DIR / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD_BYTES = 60 * 1024 * 1024  # 60 MB per photo/video

app = FastAPI(title="Daily Tracker Private Circle API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
USERNAME_RE = re.compile(r"^[a-zA-Z0-9_.-]{2,60}$")


def safe_json_list(raw: str) -> list:
    try:
        parsed = json.loads(raw or "[]")
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def safe_json_dict(raw: str) -> dict:
    try:
        parsed = json.loads(raw or "{}")
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def serialize_user(user: User, include_admin_fields: bool = False) -> dict:
    data = {
        "id": user.id,
        "space_id": user.space_id,
        "name": user.name,
        "username": user.username,
        "avatar": user.avatar,
        "accent_color": user.accent_color,
        "role": user.role,
        "is_active": user.is_active,
        "role_order": user.role_order,
    }
    if include_admin_fields:
        data["email"] = user.email or ""
        data["created_at"] = user.created_at.isoformat() if user.created_at else None
    return data


def get_space_users(db: Session, space_id: int, active_only: bool = True) -> list[User]:
    q = db.query(User).filter(User.space_id == space_id)
    if active_only:
        q = q.filter(User.is_active == True)  # noqa: E712
    return q.order_by(asc(User.role_order), asc(User.id)).all()


def serialize_media(item: MediaItem, author: Optional[User] = None) -> dict:
    return {
        "id": item.id,
        "space_id": item.space_id,
        "user_id": item.user_id,
        "author": serialize_user(author) if author else None,
        "entry_id": item.entry_id,
        "entry_date": item.entry_date,
        "media_type": item.media_type,
        "original_name": item.original_name,
        "mime_type": item.mime_type,
        "size_bytes": item.size_bytes,
        "caption": item.caption,
        "visibility": item.visibility,
        "url": f"/api/media/file/{item.id}",
        "created_at": item.created_at.isoformat() if item.created_at else None,
    }


def hydrate_entry(db: Session, entry: Optional[Entry], viewer_id: Optional[int] = None) -> Optional[dict]:
    if not entry:
        return None
    reactions = (
        db.query(Reaction, User)
        .join(User, User.id == Reaction.user_id)
        .filter(Reaction.entry_id == entry.id)
        .order_by(asc(Reaction.id))
        .all()
    )
    comments = (
        db.query(Comment, User)
        .join(User, User.id == Comment.user_id)
        .filter(Comment.entry_id == entry.id)
        .order_by(asc(Comment.id))
        .all()
    )
    media_q = db.query(MediaItem).filter(
        MediaItem.user_id == entry.user_id,
        MediaItem.entry_date == entry.entry_date,
    )
    if viewer_id is not None:
        media_q = media_q.filter((MediaItem.visibility == "space") | (MediaItem.user_id == viewer_id))
    media_items = media_q.order_by(asc(MediaItem.id)).all()

    return {
        "id": entry.id,
        "user_id": entry.user_id,
        "entry_date": entry.entry_date,
        "mood": entry.mood,
        "highlight": entry.highlight,
        "tasks": safe_json_list(entry.tasks_json),
        "studies": safe_json_list(entry.studies_json),
        "learned": safe_json_list(entry.learned_json),
        "life_notes": entry.life_notes,
        "updated_at": entry.updated_at.isoformat() if entry.updated_at else None,
        "created_at": entry.created_at.isoformat() if entry.created_at else None,
        "media": [serialize_media(m) for m in media_items],
        "reactions": [
            {
                "id": r.id,
                "emoji": r.emoji,
                "user_id": r.user_id,
                "user_name": u.name,
                "user_avatar": u.avatar,
            }
            for r, u in reactions
        ],
        "comments": [
            {
                "id": c.id,
                "body": c.body,
                "user_id": c.user_id,
                "created_at": c.created_at.isoformat() if c.created_at else None,
                "user_name": u.name,
                "user_avatar": u.avatar,
                "accent_color": u.accent_color,
            }
            for c, u in comments
        ],
    }


def serialize_account(acc: ConnectedAccount) -> dict:
    return {
        "id": acc.id,
        "user_id": acc.user_id,
        "platform": acc.platform,
        "platform_label": acc.platform_label or acc.platform.title(),
        "username_or_handle": acc.username_or_handle,
        "profile_url": acc.profile_url,
        "headline_or_notes": acc.headline_or_notes,
        "stats": safe_json_dict(acc.stats_json),
        "last_synced_at": acc.last_synced_at.isoformat() if acc.last_synced_at else None,
        "updated_at": acc.updated_at.isoformat() if acc.updated_at else None,
    }


def hydrate_private_post(db: Session, post: PrivatePost) -> dict:
    author = db.query(User).filter(User.id == post.user_id).first()
    reactions = (
        db.query(PrivatePostReaction, User)
        .join(User, User.id == PrivatePostReaction.user_id)
        .filter(PrivatePostReaction.post_id == post.id)
        .order_by(asc(PrivatePostReaction.id))
        .all()
    )
    comments = (
        db.query(PrivatePostComment, User)
        .join(User, User.id == PrivatePostComment.user_id)
        .filter(PrivatePostComment.post_id == post.id)
        .order_by(asc(PrivatePostComment.id))
        .all()
    )
    return {
        "id": post.id,
        "space_id": post.space_id,
        "user_id": post.user_id,
        "author": serialize_user(author) if author else None,
        "title": post.title,
        "content": post.content,
        "category": post.category,
        "tags": safe_json_list(post.tags_json),
        "internal_only": True,  # Guaranteed never cross-posted
        "visibility": post.visibility,
        "created_at": post.created_at.isoformat() if post.created_at else None,
        "updated_at": post.updated_at.isoformat() if post.updated_at else None,
        "reactions": [
            {
                "id": r.id,
                "emoji": r.emoji,
                "user_id": r.user_id,
                "user_name": u.name,
                "user_avatar": u.avatar,
            }
            for r, u in reactions
        ],
        "comments": [
            {
                "id": c.id,
                "body": c.body,
                "user_id": c.user_id,
                "created_at": c.created_at.isoformat() if c.created_at else None,
                "user_name": u.name,
                "user_avatar": u.avatar,
                "accent_color": u.accent_color,
            }
            for c, u in comments
        ],
    }


def compute_streak(db: Session, user_id: int) -> int:
    rows = (
        db.query(Entry.entry_date)
        .filter(Entry.user_id == user_id)
        .order_by(desc(Entry.entry_date))
        .all()
    )
    if not rows:
        return 0
    dates = {r[0] for r in rows}
    cursor = datetime.now(timezone.utc).date()
    if cursor.isoformat() not in dates:
        cursor -= timedelta(days=1)
    streak = 0
    while cursor.isoformat() in dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


# ---------------------------------------------------------------------------
# Health & Space Setup / Auth
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health():
    return {
        "ok": True,
        "backend": "python-fastapi",
        "database": "sqlite" if IS_SQLITE else "postgresql",
        "media_storage": "supabase" if is_supabase_storage_enabled() else "local",
        "time": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/space/status")
def space_status(db: Session = Depends(get_db)):
    space = db.query(Space).order_by(asc(Space.id)).first()
    if not space:
        return {"initialized": False, "space": None}
    user_count = db.query(User).filter(User.space_id == space.id).count()
    return {
        "initialized": user_count > 0,
        "space": {"id": space.id, "name": space.name},
    }


@app.post("/api/space/setup", status_code=status.HTTP_201_CREATED)
def setup_space(payload: SpaceSetupRequest, db: Session = Depends(get_db)):
    existing = db.query(Space).first()
    if existing:
        raise HTTPException(status_code=409, detail="Space is already initialized. Please log in.")

    admin_username = payload.admin.username.strip().lower()
    if not USERNAME_RE.match(admin_username):
        raise HTTPException(status_code=400, detail="Admin username must be 2-60 alphanumeric/._- chars.")

    space = Space(name=(payload.spaceName or "Our Private Circle").strip())
    db.add(space)
    db.flush()

    admin_user = User(
        space_id=space.id,
        name=payload.admin.name.strip(),
        username=admin_username,
        email=(payload.admin.email or "").strip(),
        avatar=payload.admin.avatar or "👑",
        accent_color=payload.admin.accentColor or "#d96b43",
        pin_hash=hash_secret(payload.admin.pin.strip()),
        role="admin",
        is_active=True,
        role_order=1,
    )
    db.add(admin_user)
    db.flush()

    seen_usernames = {admin_username}
    order = 2
    for m in payload.initialMembers:
        uname = m.username.strip().lower()
        if not USERNAME_RE.match(uname) or uname in seen_usernames:
            raise HTTPException(status_code=400, detail=f"Invalid or duplicate username: {m.username}")
        seen_usernames.add(uname)
        db.add(
            User(
                space_id=space.id,
                name=m.name.strip(),
                username=uname,
                email=(m.email or "").strip(),
                avatar=m.avatar or "🌙",
                accent_color=m.accentColor or "#3d5a80",
                pin_hash=hash_secret(m.pin.strip()),
                role="member",
                is_active=True,
                invited_by=admin_user.id,
                role_order=order,
            )
        )
        order += 1

    db.commit()
    db.refresh(admin_user)
    users = [serialize_user(u) for u in get_space_users(db, space.id)]
    token = create_access_token(admin_user.id, space.id, admin_user.role)
    return {
        "token": token,
        "space": {"id": space.id, "name": space.name},
        "currentUser": serialize_user(admin_user, include_admin_fields=True),
        "users": users,
    }


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    uname = payload.username.strip().lower()
    user = db.query(User).filter(User.username == uname).first()
    if not user or not verify_secret(payload.pin.strip(), user.pin_hash):
        raise HTTPException(status_code=401, detail="Invalid username or passcode.")
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Access denied: Your account has been deactivated by the main admin.",
        )

    space = db.query(Space).filter(Space.id == user.space_id).first()
    users = [serialize_user(u) for u in get_space_users(db, user.space_id)]
    token = create_access_token(user.id, user.space_id, user.role)
    return {
        "token": token,
        "space": {"id": space.id, "name": space.name},
        "currentUser": serialize_user(user, include_admin_fields=True),
        "users": users,
    }


@app.get("/api/auth/me")
def auth_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    space = db.query(Space).filter(Space.id == current_user.space_id).first()
    users = [serialize_user(u) for u in get_space_users(db, current_user.space_id)]
    return {
        "space": {"id": space.id, "name": space.name},
        "currentUser": serialize_user(current_user, include_admin_fields=True),
        "users": users,
    }


# ---------------------------------------------------------------------------
# Admin Access Control (Only Main Person / Admin decides who has access)
# ---------------------------------------------------------------------------

@app.get("/api/admin/members")
def list_members(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    members = get_space_users(db, admin.space_id, active_only=False)
    return {"members": [serialize_user(m, include_admin_fields=True) for m in members]}


@app.post("/api/admin/members", status_code=status.HTTP_201_CREATED)
def add_member(
    payload: CreateMemberRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    uname = payload.username.strip().lower()
    if not USERNAME_RE.match(uname):
        raise HTTPException(status_code=400, detail="Username must be 2-60 chars (letters, numbers, _, ., -).")
    if db.query(User).filter(User.username == uname).first():
        raise HTTPException(status_code=409, detail="Username already exists.")

    max_order = (
        db.query(User.role_order)
        .filter(User.space_id == admin.space_id)
        .order_by(desc(User.role_order))
        .first()
    )
    next_order = (max_order[0] + 1) if max_order else 2

    member = User(
        space_id=admin.space_id,
        name=payload.name.strip(),
        username=uname,
        email=(payload.email or "").strip(),
        avatar=payload.avatar or "🌸",
        accent_color=payload.accent_color or "#3d5a80",
        pin_hash=hash_secret(payload.pin.strip()),
        role=payload.role,
        is_active=True,
        invited_by=admin.id,
        role_order=next_order,
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return {
        "member": serialize_user(member, include_admin_fields=True),
        "users": [serialize_user(u) for u in get_space_users(db, admin.space_id)],
    }


@app.put("/api/admin/members/{member_id}")
def update_member(
    member_id: int,
    payload: UpdateMemberRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    member = (
        db.query(User)
        .filter(User.id == member_id, User.space_id == admin.space_id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=404, detail="Member not found.")
    if member.id == admin.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="You cannot revoke your own admin access.")
    if member.id == admin.id and payload.role == "member":
        raise HTTPException(status_code=400, detail="You cannot demote yourself from admin.")

    if payload.name and payload.name.strip():
        member.name = payload.name.strip()
    if payload.email is not None:
        member.email = payload.email.strip()
    if payload.role:
        member.role = payload.role
    if payload.is_active is not None:
        member.is_active = payload.is_active
    if payload.newPin and payload.newPin.strip():
        member.pin_hash = hash_secret(payload.newPin.strip())

    db.commit()
    db.refresh(member)
    return {
        "member": serialize_user(member, include_admin_fields=True),
        "users": [serialize_user(u) for u in get_space_users(db, admin.space_id)],
    }


@app.delete("/api/admin/members/{member_id}")
def delete_member(
    member_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if member_id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own admin account.")
    member = (
        db.query(User)
        .filter(User.id == member_id, User.space_id == admin.space_id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=404, detail="Member not found.")
    db.delete(member)
    db.commit()
    return {"ok": True, "users": [serialize_user(u) for u in get_space_users(db, admin.space_id)]}


# ---------------------------------------------------------------------------
# Daily Log Endpoints (Tasks, Studies/DSA, Learnings, Life Notes)
# ---------------------------------------------------------------------------

@app.get("/api/day/{date}")
def get_day(date: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not DATE_RE.match(date):
        raise HTTPException(status_code=400, detail="Invalid date format (expected YYYY-MM-DD).")
    users = get_space_users(db, current_user.space_id)
    entries_by_user = {}
    media_by_user = {}
    for u in users:
        row = db.query(Entry).filter(Entry.user_id == u.id, Entry.entry_date == date).first()
        entries_by_user[str(u.id)] = hydrate_entry(db, row, viewer_id=current_user.id)
        m_rows = (
            db.query(MediaItem)
            .filter(
                MediaItem.user_id == u.id,
                MediaItem.entry_date == date,
                (MediaItem.visibility == "space") | (MediaItem.user_id == current_user.id),
            )
            .order_by(asc(MediaItem.id))
            .all()
        )
        media_by_user[str(u.id)] = [serialize_media(m) for m in m_rows]
    return {
        "date": date,
        "users": [serialize_user(u) for u in users],
        "entriesByUser": entries_by_user,
        "mediaByUser": media_by_user,
    }


@app.put("/api/day/{date}")
def save_day(
    date: str,
    payload: DayEntryPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not DATE_RE.match(date):
        raise HTTPException(status_code=400, detail="Invalid date format (expected YYYY-MM-DD).")

    clean_tasks = [
        {
            "id": str(t.get("id") or f"{int(datetime.now().timestamp()*1000)}-{i}"),
            "text": str(t.get("text", "")).strip(),
            "done": bool(t.get("done", False)),
            "tag": str(t.get("tag", "")).strip(),
        }
        for i, t in enumerate(payload.tasks)
        if isinstance(t, dict) and str(t.get("text", "")).strip()
    ]

    clean_studies = [
        {
            "id": str(s.get("id") or f"{int(datetime.now().timestamp()*1000)}-{i}"),
            "topic": str(s.get("topic") or s.get("text") or "").strip(),
            "notes": str(s.get("notes", "")).strip(),
            "duration": str(s.get("duration", "")).strip(),
        }
        for i, s in enumerate(payload.studies)
        if isinstance(s, dict) and str(s.get("topic") or s.get("text") or "").strip()
    ]

    clean_learned = [
        {
            "id": str(l.get("id") or f"{int(datetime.now().timestamp()*1000)}-{i}"),
            "text": str(l.get("text") or l.get("title") or "").strip(),
        }
        for i, l in enumerate(payload.learned)
        if isinstance(l, dict) and str(l.get("text") or l.get("title") or "").strip()
    ]

    entry = (
        db.query(Entry)
        .filter(Entry.user_id == current_user.id, Entry.entry_date == date)
        .first()
    )
    if not entry:
        entry = Entry(user_id=current_user.id, entry_date=date)
        db.add(entry)

    entry.mood = (payload.mood or "😊 Happy").strip()
    entry.highlight = (payload.highlight or "").strip()
    entry.tasks_json = json.dumps(clean_tasks)
    entry.studies_json = json.dumps(clean_studies)
    entry.learned_json = json.dumps(clean_learned)
    entry.life_notes = (payload.life_notes or "").strip()

    db.commit()
    db.refresh(entry)
    return {"entry": hydrate_entry(db, entry)}


@app.post("/api/entries/{entry_id}/reactions")
def toggle_reaction(
    entry_id: int,
    payload: ReactionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    emoji = payload.emoji.strip()
    entry = (
        db.query(Entry)
        .join(User, User.id == Entry.user_id)
        .filter(Entry.id == entry_id, User.space_id == current_user.space_id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found.")

    existing = (
        db.query(Reaction)
        .filter(Reaction.entry_id == entry_id, Reaction.user_id == current_user.id, Reaction.emoji == emoji)
        .first()
    )
    if existing:
        db.delete(existing)
    else:
        db.add(Reaction(entry_id=entry_id, user_id=current_user.id, emoji=emoji))
    db.commit()
    return {"entry": hydrate_entry(db, entry)}


@app.post("/api/entries/{entry_id}/comments", status_code=status.HTTP_201_CREATED)
def add_comment(
    entry_id: int,
    payload: CommentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    body = payload.body.strip()
    if not body:
        raise HTTPException(status_code=400, detail="Comment text is required.")
    entry = (
        db.query(Entry)
        .join(User, User.id == Entry.user_id)
        .filter(Entry.id == entry_id, User.space_id == current_user.space_id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found.")

    db.add(Comment(entry_id=entry_id, user_id=current_user.id, body=body))
    db.commit()
    return {"entry": hydrate_entry(db, entry)}


@app.delete("/api/comments/{comment_id}")
def delete_comment(
    comment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment or (comment.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=404, detail="Comment not found.")
    entry_id = comment.entry_id
    db.delete(comment)
    db.commit()
    entry = db.query(Entry).filter(Entry.id == entry_id).first()
    return {"entry": hydrate_entry(db, entry)}


@app.get("/api/calendar/{year_month}")
def get_calendar(
    year_month: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not MONTH_RE.match(year_month):
        raise HTTPException(status_code=400, detail="Invalid month format (expected YYYY-MM).")
    rows = (
        db.query(Entry)
        .join(User, User.id == Entry.user_id)
        .filter(User.space_id == current_user.space_id, Entry.entry_date.like(f"{year_month}-%"))
        .order_by(asc(Entry.entry_date))
        .all()
    )
    days = {}
    for r in rows:
        tasks = safe_json_list(r.tasks_json)
        studies = safe_json_list(r.studies_json)
        learned = safe_json_list(r.learned_json)
        days.setdefault(r.entry_date, []).append(
            {
                "user_id": r.user_id,
                "mood": r.mood,
                "highlight": r.highlight,
                "taskCount": len(tasks),
                "doneCount": sum(1 for t in tasks if t.get("done")),
                "studyCount": len(studies),
                "learnedCount": len(learned),
            }
        )
    return {"yearMonth": year_month, "days": days}


@app.get("/api/search")
def search_entries(
    q: str = Query(default=""),
    userId: Optional[int] = Query(default=None),
    category: str = Query(default="all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query_str = q.strip().lower()
    rows = (
        db.query(Entry, User)
        .join(User, User.id == Entry.user_id)
        .filter(User.space_id == current_user.space_id)
        .order_by(desc(Entry.entry_date))
        .limit(300)
        .all()
    )
    results = []
    for entry, user in rows:
        if userId and entry.user_id != userId:
            continue
        tasks = safe_json_list(entry.tasks_json)
        studies = safe_json_list(entry.studies_json)
        learned = safe_json_list(entry.learned_json)

        haystack_parts = []
        if category in ("all", "tasks"):
            haystack_parts.append(" ".join(f"{t.get('text', '')} {t.get('tag', '')}" for t in tasks))
        if category in ("all", "studies"):
            haystack_parts.append(" ".join(f"{s.get('topic', '')} {s.get('notes', '')}" for s in studies))
        if category in ("all", "learned"):
            haystack_parts.append(" ".join(l.get("text", "") for l in learned))
        if category in ("all", "life"):
            haystack_parts.append(f"{entry.life_notes} {entry.highlight} {entry.mood}")

        if category != "all":
            has_cat = (
                (category == "tasks" and len(tasks) > 0)
                or (category == "studies" and len(studies) > 0)
                or (category == "learned" and len(learned) > 0)
                or (category == "life" and bool(entry.life_notes.strip() or entry.highlight.strip()))
            )
            if not has_cat:
                continue

        haystack = " ".join(haystack_parts).lower()
        if not query_str or query_str in haystack:
            results.append(
                {
                    "id": entry.id,
                    "user_id": entry.user_id,
                    "entry_date": entry.entry_date,
                    "mood": entry.mood,
                    "highlight": entry.highlight,
                    "tasks": tasks,
                    "studies": studies,
                    "learned": learned,
                    "life_notes": entry.life_notes,
                    "user_name": user.name,
                    "user_avatar": user.avatar,
                    "accent_color": user.accent_color,
                }
            )
    return {"results": results[:80]}


@app.get("/api/stats")
def get_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    users = get_space_users(db, current_user.space_id)
    stats_by_user = []
    for u in users:
        rows = db.query(Entry).filter(Entry.user_id == u.id).all()
        tasks_total = 0
        tasks_done = 0
        studies_count = 0
        learned_count = 0
        for r in rows:
            tasks = safe_json_list(r.tasks_json)
            tasks_total += len(tasks)
            tasks_done += sum(1 for t in tasks if t.get("done"))
            studies_count += len(safe_json_list(r.studies_json))
            learned_count += len(safe_json_list(r.learned_json))
        stats_by_user.append(
            {
                "user": serialize_user(u),
                "totalDays": len(rows),
                "streak": compute_streak(db, u.id),
                "tasksTotal": tasks_total,
                "tasksDone": tasks_done,
                "studiesCount": studies_count,
                "learnedCount": learned_count,
            }
        )
    return {"statsByUser": stats_by_user}


@app.put("/api/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name and payload.name.strip():
        current_user.name = payload.name.strip()
    if payload.email is not None:
        current_user.email = payload.email.strip()
    if payload.avatar and payload.avatar.strip():
        current_user.avatar = payload.avatar.strip()
    if payload.accent_color and payload.accent_color.strip():
        current_user.accent_color = payload.accent_color.strip()
    if payload.newPin and payload.newPin.strip():
        current_user.pin_hash = hash_secret(payload.newPin.strip())

    db.commit()
    db.refresh(current_user)
    return {
        "currentUser": serialize_user(current_user, include_admin_fields=True),
        "users": [serialize_user(u) for u in get_space_users(db, current_user.space_id)],
    }


@app.put("/api/space")
def update_space(
    payload: SpaceUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    space = db.query(Space).filter(Space.id == admin.space_id).first()
    space.name = payload.name.strip()
    db.commit()
    db.refresh(space)
    return {"space": {"id": space.id, "name": space.name}}


@app.get("/api/export")
def export_all(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    space = db.query(Space).filter(Space.id == current_user.space_id).first()
    users = get_space_users(db, current_user.space_id)
    rows = (
        db.query(Entry)
        .join(User, User.id == Entry.user_id)
        .filter(User.space_id == current_user.space_id)
        .order_by(desc(Entry.entry_date))
        .all()
    )
    posts = (
        db.query(PrivatePost)
        .filter(
            PrivatePost.space_id == current_user.space_id,
            (PrivatePost.visibility == "space") | (PrivatePost.user_id == current_user.id),
        )
        .order_by(desc(PrivatePost.created_at))
        .all()
    )
    profiles = []
    for u in users:
        accs = db.query(ConnectedAccount).filter(ConnectedAccount.user_id == u.id).all()
        profiles.append({"user": serialize_user(u), "accounts": [serialize_account(a) for a in accs]})

    return {
        "exportedAt": datetime.now(timezone.utc).isoformat(),
        "space": {"id": space.id, "name": space.name},
        "users": [serialize_user(u) for u in users],
        "entries": [hydrate_entry(db, r) for r in rows],
        "profiles": profiles,
        "privatePosts": [hydrate_private_post(db, p) for p in posts],
    }


# ---------------------------------------------------------------------------
# Connected Profiles Hub (LinkedIn, LeetCode, GitHub, Codeforces, etc.)
# ---------------------------------------------------------------------------

@app.get("/api/profiles")
def get_all_profiles(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    users = get_space_users(db, current_user.space_id)
    result = []
    for u in users:
        accounts = (
            db.query(ConnectedAccount)
            .filter(ConnectedAccount.user_id == u.id)
            .order_by(asc(ConnectedAccount.id))
            .all()
        )
        result.append(
            {
                "user": serialize_user(u),
                "accounts": [serialize_account(a) for a in accounts],
            }
        )
    return {"profiles": result}


@app.get("/api/profiles/{user_id}/analytics")
def get_profile_analytics(
    user_id: int,
    days: int = Query(default=30, ge=7, le=90),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = (
        db.query(User)
        .filter(User.id == user_id, User.space_id == current_user.space_id, User.is_active == True)  # noqa: E712
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Member profile not found.")

    accounts = (
        db.query(ConnectedAccount)
        .filter(ConnectedAccount.user_id == target.id)
        .order_by(asc(ConnectedAccount.id))
        .all()
    )

    entries = (
        db.query(Entry)
        .filter(Entry.user_id == target.id)
        .order_by(asc(Entry.entry_date))
        .all()
    )
    entry_by_date = {e.entry_date: e for e in entries}

    today = datetime.now(timezone.utc).date()
    timeline = []
    for offset in range(days - 1, -1, -1):
        d_iso = (today - timedelta(days=offset)).isoformat()
        e = entry_by_date.get(d_iso)
        if e:
            tasks = safe_json_list(e.tasks_json)
            studies = safe_json_list(e.studies_json)
            learned = safe_json_list(e.learned_json)
            tasks_total = len(tasks)
            tasks_done = sum(1 for t in tasks if t.get("done"))
            studies_cnt = len(studies)
            learned_cnt = len(learned)
            mood = e.mood
        else:
            tasks_total = 0
            tasks_done = 0
            studies_cnt = 0
            learned_cnt = 0
            mood = ""
        timeline.append(
            {
                "date": d_iso,
                "label": d_iso[5:],
                "tasksTotal": tasks_total,
                "tasksDone": tasks_done,
                "studiesCount": studies_cnt,
                "learnedCount": learned_cnt,
                "activityScore": tasks_done + studies_cnt + learned_cnt,
                "logged": e is not None,
                "mood": mood,
            }
        )

    total_tasks = sum(len(safe_json_list(e.tasks_json)) for e in entries)
    total_tasks_done = sum(
        sum(1 for t in safe_json_list(e.tasks_json) if t.get("done")) for e in entries
    )
    total_studies = sum(len(safe_json_list(e.studies_json)) for e in entries)
    total_learned = sum(len(safe_json_list(e.learned_json)) for e in entries)

    mood_counts = {}
    for e in entries:
        if e.mood:
            mood_counts[e.mood] = mood_counts.get(e.mood, 0) + 1

    # Private posts breakdown (respecting 'self' visibility)
    posts = (
        db.query(PrivatePost)
        .filter(
            PrivatePost.user_id == target.id,
            PrivatePost.space_id == current_user.space_id,
            (PrivatePost.visibility == "space") | (PrivatePost.user_id == current_user.id),
        )
        .all()
    )
    post_categories = {}
    for p in posts:
        post_categories[p.category] = post_categories.get(p.category, 0) + 1

    return {
        "user": serialize_user(target),
        "summary": {
            "totalDaysLogged": len(entries),
            "streak": compute_streak(db, target.id),
            "tasksTotal": total_tasks,
            "tasksDone": total_tasks_done,
            "completionRate": round((total_tasks_done / total_tasks) * 100) if total_tasks else 0,
            "studiesCount": total_studies,
            "learnedCount": total_learned,
            "privatePostsCount": len(posts),
            "connectedCount": len(accounts),
        },
        "timeline": timeline,
        "moodBreakdown": [
            {"mood": k, "count": v}
            for k, v in sorted(mood_counts.items(), key=lambda x: x[1], reverse=True)
        ],
        "postCategories": [
            {"category": k, "count": v}
            for k, v in sorted(post_categories.items(), key=lambda x: x[1], reverse=True)
        ],
        "accounts": [serialize_account(a) for a in accounts],
    }


@app.put("/api/profiles/accounts")
async def upsert_connected_account(
    payload: ConnectedAccountUpsert,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    platform = payload.platform.strip().lower()
    handle = payload.username_or_handle.strip()
    profile_url = payload.profile_url.strip() or build_default_profile_url(platform, handle)

    account = (
        db.query(ConnectedAccount)
        .filter(ConnectedAccount.user_id == current_user.id, ConnectedAccount.platform == platform)
        .first()
    )
    if not account:
        account = ConnectedAccount(user_id=current_user.id, platform=platform)
        db.add(account)

    account.platform_label = payload.platform_label.strip() or platform.title()
    account.username_or_handle = handle
    account.profile_url = profile_url
    account.headline_or_notes = payload.headline_or_notes.strip()

    sync_result = None
    if payload.stats is not None:
        account.stats_json = json.dumps(payload.stats)
    elif payload.sync and handle:
        sync_result = await sync_platform_account(platform, handle)
        if sync_result.get("synced"):
            account.stats_json = json.dumps(sync_result)
            account.last_synced_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(account)
    return {"account": serialize_account(account), "syncResult": sync_result}


@app.post("/api/profiles/accounts/{account_id}/sync")
async def sync_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = (
        db.query(ConnectedAccount)
        .join(User, User.id == ConnectedAccount.user_id)
        .filter(ConnectedAccount.id == account_id, User.space_id == current_user.space_id)
        .first()
    )
    if not account:
        raise HTTPException(status_code=404, detail="Connected account not found.")

    sync_result = await sync_platform_account(account.platform, account.username_or_handle)
    if sync_result.get("synced"):
        account.stats_json = json.dumps(sync_result)
        account.last_synced_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(account)

    return {"account": serialize_account(account), "syncResult": sync_result}


@app.delete("/api/profiles/accounts/{account_id}")
def delete_connected_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = (
        db.query(ConnectedAccount)
        .filter(ConnectedAccount.id == account_id, ConnectedAccount.user_id == current_user.id)
        .first()
    )
    if not account:
        raise HTTPException(status_code=404, detail="Connected account not found.")
    db.delete(account)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Private / Internal-Only Posts (Never cross-posted to other platforms)
# ---------------------------------------------------------------------------

@app.get("/api/private-posts")
def list_private_posts(
    category: str = Query(default="all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(PrivatePost).filter(
        PrivatePost.space_id == current_user.space_id,
        (PrivatePost.visibility == "space") | (PrivatePost.user_id == current_user.id),
    )
    if category != "all":
        q = q.filter(PrivatePost.category == category)
    posts = q.order_by(desc(PrivatePost.created_at)).limit(100).all()
    return {"posts": [hydrate_private_post(db, p) for p in posts]}


@app.post("/api/private-posts", status_code=status.HTTP_201_CREATED)
def create_private_post(
    payload: PrivatePostCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_tags = [str(t).strip().lstrip("#") for t in payload.tags if str(t).strip()][:10]
    post = PrivatePost(
        space_id=current_user.space_id,
        user_id=current_user.id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        category=payload.category.strip() or "learning",
        tags_json=json.dumps(clean_tags),
        internal_only=True,  # Strictly internal to this website; never cross-posted
        visibility=payload.visibility,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return {"post": hydrate_private_post(db, post)}


@app.delete("/api/private-posts/{post_id}")
def delete_private_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = (
        db.query(PrivatePost)
        .filter(PrivatePost.id == post_id, PrivatePost.space_id == current_user.space_id)
        .first()
    )
    if not post or (post.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=404, detail="Post not found.")
    db.delete(post)
    db.commit()
    return {"ok": True}


@app.post("/api/private-posts/{post_id}/reactions")
def toggle_private_post_reaction(
    post_id: int,
    payload: ReactionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = (
        db.query(PrivatePost)
        .filter(
            PrivatePost.id == post_id,
            PrivatePost.space_id == current_user.space_id,
            (PrivatePost.visibility == "space") | (PrivatePost.user_id == current_user.id),
        )
        .first()
    )
    if not post:
        raise HTTPException(status_code=404, detail="Post not found.")
    emoji = payload.emoji.strip()
    existing = (
        db.query(PrivatePostReaction)
        .filter(
            PrivatePostReaction.post_id == post_id,
            PrivatePostReaction.user_id == current_user.id,
            PrivatePostReaction.emoji == emoji,
        )
        .first()
    )
    if existing:
        db.delete(existing)
    else:
        db.add(PrivatePostReaction(post_id=post_id, user_id=current_user.id, emoji=emoji))
    db.commit()
    return {"post": hydrate_private_post(db, post)}


@app.post("/api/private-posts/{post_id}/comments", status_code=status.HTTP_201_CREATED)
def add_private_post_comment(
    post_id: int,
    payload: CommentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = (
        db.query(PrivatePost)
        .filter(
            PrivatePost.id == post_id,
            PrivatePost.space_id == current_user.space_id,
            (PrivatePost.visibility == "space") | (PrivatePost.user_id == current_user.id),
        )
        .first()
    )
    if not post:
        raise HTTPException(status_code=404, detail="Post not found.")
    db.add(PrivatePostComment(post_id=post_id, user_id=current_user.id, body=payload.body.strip()))
    db.commit()
    return {"post": hydrate_private_post(db, post)}


@app.delete("/api/private-posts/comments/{comment_id}")
def delete_private_post_comment(
    comment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = db.query(PrivatePostComment).filter(PrivatePostComment.id == comment_id).first()
    if not comment or (comment.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=404, detail="Comment not found.")
    post_id = comment.post_id
    db.delete(comment)
    db.commit()
    post = db.query(PrivatePost).filter(PrivatePost.id == post_id).first()
    return {"post": hydrate_private_post(db, post)}


# ---------------------------------------------------------------------------
# Personal Photos & Videos Vault (Database-backed + Daily Log integration)
# ---------------------------------------------------------------------------

@app.get("/api/media")
def list_media(
    entry_date: Optional[str] = Query(default=None),
    media_type: str = Query(default="all"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = (
        db.query(MediaItem, User)
        .join(User, User.id == MediaItem.user_id)
        .filter(
            MediaItem.space_id == current_user.space_id,
            (MediaItem.visibility == "space") | (MediaItem.user_id == current_user.id),
        )
    )
    if entry_date:
        q = q.filter(MediaItem.entry_date == entry_date)
    if media_type in ("image", "video"):
        q = q.filter(MediaItem.media_type == media_type)

    rows = q.order_by(desc(MediaItem.created_at), desc(MediaItem.id)).limit(200).all()
    return {"media": [serialize_media(m, u) for m, u in rows]}


@app.post("/api/media/upload", status_code=status.HTTP_201_CREATED)
async def upload_media(
    file: UploadFile = File(...),
    caption: str = Form(default=""),
    entry_date: str = Form(default=""),
    visibility: str = Form(default="space"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content_type = (file.content_type or "").lower()
    if content_type.startswith("image/"):
        m_type = "image"
    elif content_type.startswith("video/"):
        m_type = "video"
    else:
        raise HTTPException(
            status_code=400,
            detail="Only image and video files are supported.",
        )

    clean_date = entry_date.strip() if entry_date.strip() else None
    if clean_date and not DATE_RE.match(clean_date):
        raise HTTPException(status_code=400, detail="Invalid entry_date format (expected YYYY-MM-DD).")

    vis = visibility.strip() if visibility in ("space", "self") else "space"

    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 60 MB limit.")

    ext = Path(file.filename or "").suffix.lower()[:12]
    if not ext:
        ext = ".jpg" if m_type == "image" else ".mp4"
    stored_name = f"{uuid.uuid4().hex}{ext}"

    if is_supabase_storage_enabled():
        object_path = f"space_{current_user.space_id}/{stored_name}"
        await supabase_upload_bytes(object_path, raw_bytes, content_type)
        stored_ref = f"sb:{object_path}"
    else:
        dest_path = UPLOADS_DIR / stored_name
        dest_path.write_bytes(raw_bytes)
        stored_ref = stored_name

    linked_entry_id = None
    if clean_date:
        entry_row = (
            db.query(Entry)
            .filter(Entry.user_id == current_user.id, Entry.entry_date == clean_date)
            .first()
        )
        if entry_row:
            linked_entry_id = entry_row.id

    item = MediaItem(
        space_id=current_user.space_id,
        user_id=current_user.id,
        entry_id=linked_entry_id,
        entry_date=clean_date,
        media_type=m_type,
        filename=stored_ref,
        original_name=(file.filename or stored_name)[:255],
        mime_type=content_type,
        size_bytes=len(raw_bytes),
        caption=caption.strip(),
        visibility=vis,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"media": serialize_media(item, current_user)}


@app.get("/api/media/file/{media_id}")
async def get_media_file(
    media_id: int,
    token: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    if not token:
        raise HTTPException(status_code=401, detail="Authentication token required.")
    payload = decode_access_token(token)
    uid = int(payload.get("userId") or 0)
    viewer = db.query(User).filter(User.id == uid, User.is_active == True).first()  # noqa: E712
    if not viewer:
        raise HTTPException(status_code=401, detail="Invalid or inactive user.")

    item = (
        db.query(MediaItem)
        .filter(
            MediaItem.id == media_id,
            MediaItem.space_id == viewer.space_id,
            (MediaItem.visibility == "space") | (MediaItem.user_id == viewer.id),
        )
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Media not found.")

    if item.filename.startswith("sb:"):
        object_path = item.filename[3:]
        data = await supabase_download_bytes(object_path)
        return Response(content=data, media_type=item.mime_type)

    file_path = UPLOADS_DIR / item.filename
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Media file missing on disk.")

    return FileResponse(file_path, media_type=item.mime_type)


@app.put("/api/media/{media_id}")
def update_media_item(
    media_id: int,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(MediaItem)
        .filter(MediaItem.id == media_id, MediaItem.space_id == current_user.space_id)
        .first()
    )
    if not item or (item.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=404, detail="Media not found.")

    if "caption" in payload and payload["caption"] is not None:
        item.caption = str(payload["caption"]).strip()
    if payload.get("visibility") in ("space", "self"):
        item.visibility = payload["visibility"]

    db.commit()
    db.refresh(item)
    author = db.query(User).filter(User.id == item.user_id).first()
    return {"media": serialize_media(item, author)}


@app.delete("/api/media/{media_id}")
async def delete_media_item(
    media_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(MediaItem)
        .filter(MediaItem.id == media_id, MediaItem.space_id == current_user.space_id)
        .first()
    )
    if not item or (item.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=404, detail="Media not found.")

    if item.filename.startswith("sb:"):
        try:
            await supabase_delete_object(item.filename[3:])
        except Exception:
            pass
    else:
        file_path = UPLOADS_DIR / item.filename
        if file_path.is_file():
            try:
                file_path.unlink()
            except OSError:
                pass

    db.delete(item)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Serve built React frontend in production
# ---------------------------------------------------------------------------

CLIENT_DIST = Path(__file__).resolve().parent.parent / "client" / "dist"
if CLIENT_DIST.exists():
    assets_dir = CLIENT_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found.")
        candidate = CLIENT_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(CLIENT_DIST / "index.html")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "4000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
