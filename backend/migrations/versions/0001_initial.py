"""Initial document and booking schema."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("documents", sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True), sa.Column("filename", sa.String(255), nullable=False), sa.Column("content_type", sa.String(128), nullable=False), sa.Column("file_size_bytes", sa.Integer(), nullable=False), sa.Column("chunking_strategy", sa.String(16), nullable=False), sa.Column("num_chunks", sa.Integer(), nullable=False), sa.Column("num_characters", sa.Integer(), nullable=False), sa.Column("embedding_model", sa.String(128), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_table("bookings", sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True), sa.Column("session_id", sa.String(128), nullable=False), sa.Column("name", sa.String(100), nullable=False), sa.Column("email", sa.String(320), nullable=False), sa.Column("interview_date", sa.Date(), nullable=False), sa.Column("interview_time", sa.Time(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False), sa.UniqueConstraint("email", "interview_date", "interview_time", name="uq_booking_slot"))
    op.create_index("ix_bookings_session_id", "bookings", ["session_id"])
    op.create_index("ix_bookings_email", "bookings", ["email"])


def downgrade() -> None:
    op.drop_index("ix_bookings_email", table_name="bookings")
    op.drop_index("ix_bookings_session_id", table_name="bookings")
    op.drop_table("bookings")
    op.drop_table("documents")
