from __future__ import annotations

from sqlalchemy import select, func
from datetime import datetime, timezone
import uuid

from db import make_engine, session_scope
from models import Node, Edge, EdgeType


def main():
    engine = make_engine()
    # Simple demo: count nodes and edges, and list Alice's neighbors by edge
    with session_scope(engine) as s:
        nodes_count = s.scalar(select(func.count()).select_from(Node))
        edges_count = s.scalar(select(func.count()).select_from(Edge))
        print(f"Nodes: {nodes_count}, Edges: {edges_count}")

        # Find neighbors starting from node with name == 'Alice'
        # name is stored as properties->'name'->>'value'
        alice_id = s.scalar(
            select(Node.internal_id).where(Node.properties["name"]["value"].astext == "Alice")
        )
        if alice_id:
            print(f"Alice internal_id: {alice_id}")
            q = (
                select(Edge.type, Edge.destiny_node_internal_id)
                .where(Edge.source_node_internal_id == alice_id)
                .order_by(Edge.type)
            )
            rows = s.execute(q).all()
            for t, neighbor in rows:
                print(f"- {t} -> {neighbor}")
        else:
            print("Alice not found (did you run with fresh seed data?)")

        # --- CRUD EXAMPLES ---
        # Insert a temporary Person node
        temp_internal_id = f"person:temp_demo_{uuid.uuid4().hex[:8]}"
        temp_node = Node(
            label="Person",
            internal_id=temp_internal_id,
            tags=[{"key": "env", "value": "demo"}],
            properties={
                "name": {"type": "string", "value": "Temp Demo"},
                "age": {"type": "number", "value": 30},
            },
            created_at=datetime.now(timezone.utc),
        )
        s.add(temp_node)
        s.flush()  # push INSERT so we can reference it below
        print(f"Inserted Node: {temp_internal_id}")

        # Update the node's properties
        temp_node.properties["age"]["value"] = 31
        temp_node.properties["nickname"] = {"type": "string", "value": "TD"}
        s.flush()
        print(f"Updated Node properties for {temp_internal_id}")

        # Create and remove a temporary Edge between Alice and Bob using a new type
        alice_internal_id = alice_id
        bob_internal_id = s.scalar(
            select(Node.internal_id).where(Node.properties["name"]["value"].astext == "Bob")
        )
        if alice_internal_id and bob_internal_id:
            # Ensure edge type exists
            if s.get(EdgeType, "MENTORS") is None:
                s.add(EdgeType(type="MENTORS"))
                s.flush()

            edge = Edge(
                source_node_internal_id=alice_internal_id,
                destiny_node_internal_id=bob_internal_id,
                type="MENTORS",
                internal_id=f"mentors:{uuid.uuid4().hex[:8]}",
                tags=[],
                properties={"since": {"type": "number", "value": 2024}},
                created_at=datetime.now(timezone.utc),
            )
            s.add(edge)
            s.flush()
            print(f"Inserted Edge: {edge.type} {edge.source_node_internal_id} -> {edge.destiny_node_internal_id}")

            # Update the edge
            edge.properties["notes"] = {"type": "string", "value": "temporary demo relation"}
            s.flush()
            print("Updated Edge properties (added notes)")

            # Delete the edge
            s.delete(edge)
            s.flush()
            print("Deleted temporary Edge")
        else:
            print("Skipping Edge demo: could not find both Alice and Bob")

        # Delete the temporary node
        s.delete(temp_node)
        s.flush()
        print(f"Deleted Node: {temp_internal_id}")


if __name__ == "__main__":
    main()
