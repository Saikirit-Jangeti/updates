from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Space(Base):
    __tablename__ = "spaces"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, default="Our Daily Circle")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    users = relationship("User", back_populates="space", cascade="all, delete-orphan")
    private_posts = relationship("PrivatePost", back_populates="space", cascade="all, delete-orphan")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    space_id = Column(Integer, ForeignKey("spaces.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)
    username = Column(String(60), nullable=False, unique=True, index=True)
    email = Column(String(160), nullable=True)
    avatar = Column(String(16), nullable=False, default="🌻")
    accent_color = Column(String(24), nullable=False, default="#d96b43")
    pin_hash = Column(String(256), nullable=False)
    role = Column(String(20), nullable=False, default="member")  # "admin" | "member"
    is_active = Column(Boolean, nullable=False, default=True)
    invited_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    role_order = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    space = relationship("Space", back_populates="users")
    entries = relationship("Entry", back_populates="user", cascade="all, delete-orphan")
    connected_accounts = relationship("ConnectedAccount", back_populates="user", cascade="all, delete-orphan")
    private_posts = relationship("PrivatePost", back_populates="user", cascade="all, delete-orphan")


class Entry(Base):
    __tablename__ = "entries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    entry_date = Column(String(10), nullable=False)  # YYYY-MM-DD
    mood = Column(String(60), nullable=False, default="😊 Happy")
    highlight = Column(Text, nullable=False, default="")
    tasks_json = Column(Text, nullable=False, default="[]")
    studies_json = Column(Text, nullable=False, default="[]")
    learned_json = Column(Text, nullable=False, default="[]")
    life_notes = Column(Text, nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="entries")
    reactions = relationship("Reaction", back_populates="entry", cascade="all, delete-orphan")
    comments = relationship("Comment", back_populates="entry", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("user_id", "entry_date", name="uq_user_entry_date"),
        Index("idx_entries_date", "entry_date"),
        Index("idx_entries_user_date", "user_id", "entry_date"),
    )


class Reaction(Base):
    __tablename__ = "reactions"

    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey("entries.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    emoji = Column(String(16), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    entry = relationship("Entry", back_populates="reactions")
    user = relationship("User")

    __table_args__ = (UniqueConstraint("entry_id", "user_id", "emoji", name="uq_entry_user_emoji"),)


class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey("entries.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    body = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    entry = relationship("Entry", back_populates="comments")
    user = relationship("User")


class ConnectedAccount(Base):
    __tablename__ = "connected_accounts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    platform = Column(String(40), nullable=False)  # leetcode, linkedin, github, codeforces, hackerrank, gfg, x, portfolio, custom
    platform_label = Column(String(80), nullable=False, default="")
    username_or_handle = Column(String(120), nullable=False, default="")
    profile_url = Column(String(400), nullable=False, default="")
    headline_or_notes = Column(Text, nullable=False, default="")
    stats_json = Column(Text, nullable=False, default="{}")
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="connected_accounts")

    __table_args__ = (
        UniqueConstraint("user_id", "platform", name="uq_user_platform"),
    )


class PrivatePost(Base):
    """Internal-only posts that are strictly kept inside this platform and never cross-posted."""
    __tablename__ = "private_posts"

    id = Column(Integer, primary_key=True, index=True)
    space_id = Column(Integer, ForeignKey("spaces.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False, default="")
    content = Column(Text, nullable=False)
    category = Column(String(40), nullable=False, default="learning")  # learning, dsa, project, life, note
    tags_json = Column(Text, nullable=False, default="[]")
    internal_only = Column(Boolean, nullable=False, default=True)  # Always true: never posted to other platforms
    visibility = Column(String(20), nullable=False, default="space")  # "space" (approved circle) | "self" (only me)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    space = relationship("Space", back_populates="private_posts")
    user = relationship("User", back_populates="private_posts")
    reactions = relationship("PrivatePostReaction", back_populates="post", cascade="all, delete-orphan")
    comments = relationship("PrivatePostComment", back_populates="post", cascade="all, delete-orphan")


class PrivatePostReaction(Base):
    __tablename__ = "private_post_reactions"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("private_posts.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    emoji = Column(String(16), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    post = relationship("PrivatePost", back_populates="reactions")
    user = relationship("User")

    __table_args__ = (UniqueConstraint("post_id", "user_id", "emoji", name="uq_post_user_emoji"),)


class PrivatePostComment(Base):
    __tablename__ = "private_post_comments"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("private_posts.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    body = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    post = relationship("PrivatePost", back_populates="comments")
    user = relationship("User")


class MediaItem(Base):
    """Personal photos & videos stored on disk with metadata in SQLite, optionally linked to a Daily Log date."""
    __tablename__ = "media_items"

    id = Column(Integer, primary_key=True, index=True)
    space_id = Column(Integer, ForeignKey("spaces.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    entry_id = Column(Integer, ForeignKey("entries.id", ondelete="SET NULL"), nullable=True)
    entry_date = Column(String(10), nullable=True, index=True)  # YYYY-MM-DD
    media_type = Column(String(16), nullable=False)  # "image" | "video"
    filename = Column(String(255), nullable=False)
    original_name = Column(String(255), nullable=False, default="")
    mime_type = Column(String(120), nullable=False, default="application/octet-stream")
    size_bytes = Column(Integer, nullable=False, default=0)
    caption = Column(Text, nullable=False, default="")
    visibility = Column(String(20), nullable=False, default="space")  # "space" | "self"
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User")
