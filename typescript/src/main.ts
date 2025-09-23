import { db, client } from './db.js';
import { nodes, edges } from './schema.js';
import { sql, eq } from 'drizzle-orm';

async function main() {
  await client.connect();
  try {
    // Counts
    const nodesRes = await db.execute(sql`select count(*)::text as count from graph.nodes`);
    const nodesCount = (nodesRes as any).rows?.[0]?.count;
    const edgesRes = await db.execute(sql`select count(*)::text as count from graph.edges`);
    const edgesCount = (edgesRes as any).rows?.[0]?.count;
    console.log(`Nodes: ${nodesCount}, Edges: ${edgesCount}`);

    // Example: list neighbors for person:alice by joining edges to nodes via internal_id
    const aliceId = 'person:alice';
    const neighborsRes = await db.execute(sql`
      select n.internal_id as neighbor_internal_id,
             n.properties -> 'name' ->> 'value' as neighbor_name
      from ${edges} e
      join ${nodes} n on n.internal_id = e.destiny_node_internal_id
      where e.source_node_internal_id = ${aliceId}
    `);
    const neighbors = (neighborsRes as any).rows ?? [];

    console.log('Alice neighbors:');
    for (const row of neighbors) {
      console.log(`- ${row.neighbor_internal_id} (${row.neighbor_name})`);
    }

    // ---- CRUD demo (create, read, update, delete) on graph.nodes and graph.edges ----
    const tempId = `demo:${Date.now()}`;

    // Create a demo node
    const insertedRes = await db.execute(sql`
      insert into graph.nodes (label, internal_id, tags, properties, created_at)
      values (
        'person',
        ${tempId},
        '[]'::jsonb,
        jsonb_build_object('name', jsonb_build_object('type','string','value','Demo Node')),
        now()
      )
      returning id::text as id
    `);
    const newNodeId = (insertedRes as any).rows?.[0]?.id;
    console.log(`Created node ${tempId} (id=${newNodeId})`);

    // Read it back
    const read1Res = await db.execute(sql`
      select internal_id,
             properties -> 'name' ->> 'value' as name
      from ${nodes}
      where internal_id = ${tempId}
    `);
    const read1 = (read1Res as any).rows?.[0];
    console.log(`Read node: internal_id=${read1?.internal_id}, name=${read1?.name}`);

    // Update its name
    await db.execute(sql`
      update ${nodes}
      set properties = jsonb_set(properties, '{name}', jsonb_build_object('type','string','value','Updated Demo'))
      where internal_id = ${tempId}
    `);
    const read2Res = await db.execute(sql`
      select internal_id,
             properties -> 'name' ->> 'value' as name
      from ${nodes}
      where internal_id = ${tempId}
    `);
    const read2 = (read2Res as any).rows?.[0];
    console.log(`Updated node: internal_id=${read2?.internal_id}, name=${read2?.name}`);

    // Create an edge from Alice to the demo node, then delete it
    const edgeInsertedRes = await db.execute(sql`
      insert into ${edges} (type, source_node_internal_id, destiny_node_internal_id, created_at)
      values ('knows', ${aliceId}, ${tempId}, now())
      returning id::text as id
    `);
    const newEdgeId = (edgeInsertedRes as any).rows?.[0]?.id;
    console.log(`Created edge (id=${newEdgeId}) from ${aliceId} -> ${tempId}`);

    await db.execute(sql`
      delete from ${edges}
      where source_node_internal_id = ${aliceId} and destiny_node_internal_id = ${tempId}
    `);
    console.log(`Deleted edge from ${aliceId} -> ${tempId}`);

    // Delete the demo node
    await db.execute(sql`delete from ${nodes} where internal_id = ${tempId}`);
    console.log(`Deleted node ${tempId}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
