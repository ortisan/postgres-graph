import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { NodeLabel } from './NodeLabel.js';
import { Edge } from './Edge.js';

@Entity({ schema: 'graph', name: 'nodes' })
@Index('nodes_internal_id_idx', ['internalId'])
@Index('nodes_gin_props', { synchronize: false })
@Index('nodes_tags_gin', { synchronize: false })
@Index('nodes_name_idx', { synchronize: false })
export class Node {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string; // bigints come as strings in JS

  @Column({ type: 'varchar', length: 50, default: 'node' })
  label!: string;

  @ManyToOne(() => NodeLabel, (l) => l.nodes)
  @JoinColumn({ name: 'label', referencedColumnName: 'label' })
  labelRef!: NodeLabel;

  @Column({ name: 'internal_id', type: 'varchar', length: 100, nullable: true, unique: true })
  internalId!: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  tags!: Array<{ key: string; value: string }>;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  properties!: Record<string, { type: string; value: unknown }>;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany(() => Edge, (e) => e.sourceNode)
  outEdges!: Edge[];

  @OneToMany(() => Edge, (e) => e.destinyNode)
  inEdges!: Edge[];
}
