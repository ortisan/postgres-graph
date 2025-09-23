import { Entity, PrimaryColumn, OneToMany } from 'typeorm';
import { Edge } from './Edge.js';

@Entity({ schema: 'graph', name: 'edge_types' })
export class EdgeType {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  type!: string;

  @OneToMany(() => Edge, (edge) => edge.typeRef)
  edges!: Edge[];
}
