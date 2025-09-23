import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Node } from './Node.js';
import { EdgeType } from './EdgeType.js';

@Entity({ schema: 'graph', name: 'edges' })
@Index('edges_unique_rel', ['sourceNodeInternalId', 'destinyNodeInternalId', 'type'], { unique: true })
@Index('edges_source_node_internal_id_idx', ['sourceNodeInternalId'])
@Index('edges_destiny_node_internal_id_idx', ['destinyNodeInternalId'])
@Index('edges_type_idx', ['type'])
@Index('edges_internal_id_idx', ['internalId'])
@Index('edges_gin_props', { synchronize: false })
@Index('edges_tags_gin', { synchronize: false })
export class Edge {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'source_node_internal_id', type: 'varchar', length: 100 })
  sourceNodeInternalId!: string;

  @Column({ name: 'destiny_node_internal_id', type: 'varchar', length: 100 })
  destinyNodeInternalId!: string;

  @Column({ type: 'varchar', length: 50 })
  type!: string;

  @ManyToOne(() => EdgeType, (t) => t.edges)
  @JoinColumn({ name: 'type', referencedColumnName: 'type' })
  typeRef!: EdgeType;

  @Column({ name: 'internal_id', type: 'varchar', length: 100, nullable: true, unique: true })
  internalId!: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  tags!: Array<{ key: string; value: string }>;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  properties!: Record<string, { type: string; value: unknown }>;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => Node, (n) => n.outEdges, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'source_node_internal_id', referencedColumnName: 'internalId' })
  sourceNode!: Node;

  @ManyToOne(() => Node, (n) => n.inEdges, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'destiny_node_internal_id', referencedColumnName: 'internalId' })
  destinyNode!: Node;
}
