import { parseArgs } from "util";
import { startOrbitDB, stopOrbitDB } from '@orbitdb/liftoff';
import { exportarIdentidad, importarIdentidad } from './identidad.mjs'

const { values, positionals } = parseArgs({
  args: Bun.argv,
  options: {
    nodo: {
      type: "string",
    },
    claves: {
      type: "string",
    }
  },
  strict: true,
  allowPositionals: true,
});

if( values.nodo === undefined ) {
    console.log("falta --nodo NombreCarpeta");
} else

if ( values.claves === undefined ) {
    console.log("falta --claves NombreArchivoLlavesPrivadasDeIdentidad.json");
} else {

async function main() {
const orbitdb2 = await startOrbitDB({ directory: values.nodo });
await exportarIdentidad( orbitdb2, values.claves );
await stopOrbitDB(orbitdb2);
}
main();

}
