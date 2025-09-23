"""
SQLAlchemy ORM mappings for the Postgres Graph schema (graph schema).

This module maps the following tables:
- graph.node_labels
- graph.edge_types
- graph.nodes
- graph.edges

It intentionally does not attempt to create the schema/tables (no metadata.create_all)
because this repo provisions the database via initdb SQL scripts. Use these
models to query an existing database created by docker-compose.
"""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


GRAPH_SCHEMA = "graph"


class Base(DeclarativeBase):
    __abstract__ = True
    # Ensure all tables live in the graph schema unless overridden
    __table_args__ = {"schema": GRAPH_SCHEMA}


class NodeLabel(Base):
    __tablename__ = "node_labels"

    # Columns
    label: Mapped[str] = mapped_column(String(50), primary_key=True)

    # Relationships
    nodes: Mapped[List[Node]] = relationship(back_populates="label_ref", cascade="all, delete-orphan")  # type: ignore[name-defined]


class EdgeType(Base):
    __tablename__ = "edge_types"

    # Columns
    type: Mapped[str] = mapped_column(String(50), primary_key=True)

    # Relationships
    edges: Mapped[List[Edge]] = relationship(back_populates="type_ref", cascade="all, delete-orphan")  # type: ignore[name-defined]


class Node(Base):
    __tablename__ = "nodes"

    # Columns
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    label: Mapped[str] = mapped_column(String(50), ForeignKey(f"{GRAPH_SCHEMA}.node_labels.label"), default="node")
    internal_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    tags: Mapped[list] = mapped_column(JSONB, default=list)
    properties: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")

    # Constraints / Indexes
    __table_args__ = (
        UniqueConstraint("internal_id", name="nodes_internal_id_unique"),
        Index("nodes_gin_props", properties, postgresql_using="gin"),
        Index("nodes_tags_gin", tags, postgresql_using="gin"),
        Index("nodes_name_idx", (properties["name"]["value"].astext), postgresql_using=None),
        Index("nodes_internal_id_idx", internal_id),
        {"schema": GRAPH_SCHEMA},
    )

    # Optimistic locking
    __mapper_args__ = {
        "version_id_col": version,
        "version_id_generator": lambda v: (v or 0) + 1,
    }

    # Relationships
    label_ref: Mapped[NodeLabel] = relationship(back_populates="nodes")
    out_edges: Mapped[List[Edge]] = relationship(
        back_populates="source_node",
        foreign_keys=lambda: [Edge.source_node_internal_id],  # type: ignore[name-defined]
        primaryjoin=lambda: Node.internal_id == Edge.source_node_internal_id,  # type: ignore[name-defined]
        viewonly=True,
    )
    in_edges: Mapped[List[Edge]] = relationship(
        back_populates="destiny_node",
        foreign_keys=lambda: [Edge.destiny_node_internal_id],  # type: ignore[name-defined]
        primaryjoin=lambda: Node.internal_id == Edge.destiny_node_internal_id,  # type: ignore[name-defined]
        viewonly=True,
    )


class Edge(Base):
    __tablename__ = "edges"

    # Columns
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    source_node_internal_id: Mapped[str] = mapped_column(
        String(100), ForeignKey(f"{GRAPH_SCHEMA}.nodes.internal_id", ondelete="CASCADE")
    )
    destiny_node_internal_id: Mapped[str] = mapped_column(
        String(100), ForeignKey(f"{GRAPH_SCHEMA}.nodes.internal_id", ondelete="CASCADE")
    )
    type: Mapped[str] = mapped_column(String(50), ForeignKey(f"{GRAPH_SCHEMA}.edge_types.type"))
    internal_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    tags: Mapped[list] = mapped_column(JSONB, default=list)
    properties: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")

    # Constraints / Indexes
    __table_args__ = (
        UniqueConstraint("internal_id", name="edges_internal_id_unique"),
        Index(
            "edges_unique_rel",
            source_node_internal_id,
            destiny_node_internal_id,
            type,
            unique=True,
        ),
        Index("edges_source_node_internal_id_idx", source_node_internal_id),
        Index("edges_destiny_node_internal_id_idx", destiny_node_internal_id),
        Index("edges_type_idx", type),
        Index("edges_internal_id_idx", internal_id),
        Index("edges_gin_props", properties, postgresql_using="gin"),
        Index("edges_tags_gin", tags, postgresql_using="gin"),
        {"schema": GRAPH_SCHEMA},
    )

    # Optimistic locking
    __mapper_args__ = {
        "version_id_col": version,
        "version_id_generator": lambda v: (v or 0) + 1,
    }

    # Relationships
    source_node: Mapped[Node] = relationship(
        primaryjoin=lambda: Node.internal_id == Edge.source_node_internal_id,  # type: ignore[name-defined]
        viewonly=True,
    )
    destiny_node: Mapped[Node] = relationship(
        primaryjoin=lambda: Node.internal_id == Edge.destiny_node_internal_id,  # type: ignore[name-defined]
        viewonly=True,
    )
    type_ref: Mapped[EdgeType] = relationship(back_populates="edges")
