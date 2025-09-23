import { Entity, PrimaryColumn, Column, OneToMany } from 'typeorm';
import { Node } from './Node.js';

@Entity({ schema: 'graph', name: 'node_labels' })
export class NodeLabel {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  label!: string;

  @OneToMany(() => Node, (node) => node.labelRef)
  nodes!: Node[];
}
