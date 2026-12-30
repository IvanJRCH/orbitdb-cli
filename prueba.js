import { startOrbitDB, stopOrbitDB } from '@orbitdb/liftoff';
import { importarIdentidad } from './identidad.mjs';

let identidad
{
const orbitdb = await startOrbitDB({ directory: './NODO' })
identidad = await importarIdentidad(orbitdb, 'NODO.JSON');
await stopOrbitDB(orbitdb);
}
// Hay que pasar la identidad importada; si no, startOrbitDB crea una nueva al azar
const orbitdb = await startOrbitDB({ directory: './NODO', identity: identidad })
console.log( orbitdb.identity.id );

const eventos = await orbitdb.open('/orbitdb/zdpuAw8H1igFoEFe14mMAzLa13PANSkMckgyJxJAgHPMYfA9C');
const documentos = await orbitdb.open('/orbitdb/zdpuAp1Lv4Xqrhd4fk1Utt2yJ1nFgmQHBy3wwTmKDcNyucFH2');

await eventos.add("nueva actualizacion disponible en la interfaz");
console.log( await eventos.all() );

await documentos.put({ _id: ' nota1', mensaje: 'hola esto es una prueba' });
console.log( await documentos.query(o=>true) );

await eventos.close();
await documentos.close();
await stopOrbitDB(orbitdb);
