// orbitdb-bd.js — crear una base de datos con el dueño (--claves) y una lista
// arbitraria de identidades autorizadas (--id = identity.id de cada usuario).
//
// Ejemplos:
//   bun orbitdb-bd.js --nodo nodo1 --claves claves1.json \
//     --ac ipfs --nombre nueva --id zdpuA... --id zdpuB...
//
//   bun orbitdb-bd.js --nodo nodo1 --claves claves1.json \
//     --ac orbitdb --id zdpuA... --id zdpuB...

import { parseArgs } from "util";
import { startOrbitDB } from '@orbitdb/liftoff';
import { IPFSAccessController, OrbitDBAccessController } from '@orbitdb/core';
import { importarIdentidad } from './identidad.mjs'

// Cierre del nodo. En Bun 1.4, libp2p.stop() (llamado por stopOrbitDB) se
// queda colgado; cerramos el resto y terminamos el proceso de una sola vez.
const detener = async (orbitdb, salir = false) => {
  await orbitdb.stop()
  if (typeof Bun === 'undefined') {
    await orbitdb.ipfs.stop()
  }
  await orbitdb.ipfs.blockstore.unwrap().unwrap().child.db.close()
  if (salir && typeof Bun !== 'undefined') {
    // Vuelca stdout antes de salir (sin esto, Bun puede truncar los console.log)
    await new Promise(resolve => process.stdout.write('', resolve))
    process.exit(0)
  }
}

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    nodo:   { type: "string" },                  // carpeta del nodo dueño
    claves: { type: "string" },                  // JSON con la identidad privada del dueño
    id:     { type: "string", multiple: true },  // identity.id de los otros usuarios (repetible)
    ac:     { type: "string" },                  // "ipfs" | "orbitdb" (por defecto "ipfs")
    nombre: { type: "string" },                  // nombre de la base (por defecto "nueva")
    tipo:   { type: "string" }                   // documents | events | keyvalue (por defecto "documents")
  },
  strict: true,
  allowPositionals: true,
});

if (values.nodo === undefined) {
  console.log("falta --nodo NombreCarpeta");
} else if (values.claves === undefined) {
  console.log("falta --claves NombreArchivoLlavesPrivadasDeIdentidad.json");
} else if (values.ac !== undefined && values.ac !== 'ipfs' && values.ac !== 'orbitdb') {
  console.log("--ac debe ser 'ipfs' o 'orbitdb'");
} else {

const carpetaNodo = values.nodo;
const archivoClaves = values.claves;
const tipoAC = values.ac ?? 'ipfs';
const nombre = values.nombre ?? 'nueva';
const tipo = values.tipo ?? 'documents';

// --id se puede repetir y también admitir varios separados por coma
const idsExtra = (values.id ?? [])
  .flatMap(s => s.split(','))
  .map(s => s.trim())
  .filter(Boolean);

async function main() {
  // 1. Instalar la identidad del dueño desde el JSON de claves privadas.
  //    importarIdentidad necesita un orbitdb abierto para acceder al keystore y a IPFS.
  let identidadDueno
  {
    const orbitdb = await startOrbitDB({ directory: carpetaNodo })
    identidadDueno = await importarIdentidad(orbitdb, archivoClaves)
    await detener(orbitdb)
  }

  // 2. Arrancar de nuevo con esa identidad: el dueño firma el manifiesto y las entradas.
  const orbitdb = await startOrbitDB({ directory: carpetaNodo, identity: identidadDueno })
  const idDueno = orbitdb.identity.id

  // El dueño siempre queda en la lista de escritura, junto con los ids indicados
  const write = [...new Set([idDueno, ...idsExtra])]

  const AccessController = tipoAC === 'orbitdb'
    ? OrbitDBAccessController({ write })
    : IPFSAccessController({ write })

  const db = await orbitdb.open(nombre, { type: tipo, AccessController })

  console.log('tipoAC             ', tipoAC);
  console.log('tipo:              ', tipo)
  console.log('dueño:             ', idDueno)
  console.log('access controller: ', db.access.type)
  console.log('permisos write:    ', write.join(', '))
  console.log('direccion:         ', db.address.toString())
  console.log('direccion ACL:     ', db.access.address.toString())
  if (tipoAC === 'orbitdb') {
    console.log('nota: con OrbitDBAccessController se puede cambiar la lista después con db.access.grant/revoke')
  }

  await db.close()
  await detener(orbitdb, true)
}
await main();

}
