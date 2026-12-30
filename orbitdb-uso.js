// orbitdb-uso.js — abrir por dirección una base creada con orbitdb-bd.js y
// leer / escribir / borrar / cambiar permisos.
//
// Ejemplos:
//   bun orbitdb-uso.js --nodo NODO --claves NODO.JSON \
//     --direccion /orbitdb/zdpuArkB... --put '{"_id":"1","valor":"hola"}'
//
//   bun orbitdb-uso.js --nodo NODO --claves NODO.JSON \
//     --direccion /orbitdb/zdpuArkB... --get
//
//   bun orbitdb-uso.js --nodo NODO1 --claves NODO1.JSON \
//     --sync-de NODO --direccion /orbitdb/zdpuArkB... \
//     --put '{"_id":"2","valor":"desde el co-admin"}'

import fs from 'node:fs'
import { parseArgs } from "util";
import { startOrbitDB } from '@orbitdb/liftoff';
import { importarIdentidad } from './identidad.mjs'

const detener = async (orbitdb, salir = false) => {
  await orbitdb.stop()
  if (typeof Bun === 'undefined') {
    await orbitdb.ipfs.stop()
  }
  await orbitdb.ipfs.blockstore.unwrap().unwrap().child.db.close()
  if (salir && typeof Bun !== 'undefined') {
    await new Promise(resolve => process.stdout.write('', resolve))
    process.exit(0)
  }
}

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    nodo:       { type: "string" },
    claves:     { type: "string" },
    direccion:  { type: "string" },
    'sync-de':  { type: "string" },
    put:        { type: "string" },
    del:        { type: "string" },
    clave:      { type: "string" },
    get:        { type: "boolean" },
    grant:      { type: "string" },
    revoke:     { type: "string" }
  },
  strict: true,
  allowPositionals: true,
});

if (values.nodo === undefined) {
  console.log("falta --nodo NombreCarpeta");
} else if (values.claves === undefined) {
  console.log("falta --claves ArchivoJsonDeLaIdentidad.json");
} else if (values.direccion === undefined) {
  console.log("falta --direccion /orbitdb/zdpu... (la que imprimió orbitdb-bd.js)");
} else {

const carpetaNodo = values.nodo;
const archivoClaves = values.claves;
const direccion = values.direccion.startsWith('/orbitdb/')
  ? values.direccion
  : `/orbitdb/${values.direccion}`;

async function main() {
  // Opcional: traer ipfs/ y orbitdb/ del nodo dueño, conservando keystore/
  if (values['sync-de']) {
    const origen = values['sync-de']
    fs.rmSync(`${carpetaNodo}/ipfs`, { recursive: true, force: true })
    fs.rmSync(`${carpetaNodo}/orbitdb`, { recursive: true, force: true })
    fs.cpSync(`${origen}/ipfs`, `${carpetaNodo}/ipfs`, { recursive: true })
    fs.cpSync(`${origen}/orbitdb`, `${carpetaNodo}/orbitdb`, { recursive: true })
    console.log('sincronizado desde:', origen)
  }

  // Importar la identidad del nodo desde su JSON de claves privadas
  let identidad
  {
    const orbitdb = await startOrbitDB({ directory: carpetaNodo })
    identidad = await importarIdentidad(orbitdb, archivoClaves)
    await detener(orbitdb)
  }

  const orbitdb = await startOrbitDB({ directory: carpetaNodo, identity: identidad })
  const db = await orbitdb.open(direccion)
  const tipo = db.type

  console.log('base:      ', db.address.toString())
  console.log('tipo:      ', tipo, '| AC:', db.access.type, '| identidad:', orbitdb.identity.id)

  if (values.put !== undefined) {
    if (tipo === 'keyvalue') {
      const obj = JSON.parse(values.put)
      const clave = values.clave ?? obj.clave ?? obj._id
      await db.put(clave, obj.valor ?? obj)
    } else {
      await db.put(JSON.parse(values.put))
    }
    console.log('put OK')
  }

  if (values.del !== undefined) {
    await db.del(values.del)
    console.log('del OK:', values.del)
  }

  if (values.grant !== undefined) {
    await db.access.grant('write', values.grant)
    console.log('grant OK:', values.grant)
  }

  if (values.revoke !== undefined) {
    await db.access.revoke('write', values.revoke)
    console.log('revoke OK:', values.revoke)
  }

  if (values.get || (values.put === undefined && values.del === undefined &&
                     values.grant === undefined && values.revoke === undefined)) {
    const datos = tipo === 'keyvalue'
      ? (values.clave ? await db.get(values.clave) : await db.all())
      : (db.query ? await db.query(() => true) : await db.all())
    console.log('contenido:', JSON.stringify(datos, null, 2))
  }

  await db.close()
  await detener(orbitdb, true)
}
await main();

}
