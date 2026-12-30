# orbitdb-cli

## instalar

```bash
git clone https://github.com/IvanJRCH/orbitdb-cli.git
cd orbitdb-cli
pnpm install
```

## crear nodo

```bun
bun orbitdb-node.js --nodo NODO --claves NODO.JSON
```

La carpeta "NODO" es tu nodo ipfs+orbitdb
El archivo "NODO.JSON" son las llaves privadas del dueño del nodo, depende de NODO/keystore

## crear base de datos o tabla (como quieras verlo)

```bun
bun orbitdb-bd.js --nodo NODO --claves NODO.JSON --nombre tabla1 --tipo events --ac ipfs >> tablas.txt
```
```bun
bun orbitdb-bd.js --nodo NODO --claves NODO.JSON --nombre tabla2 --tipo documents --ac orbitdb >> tablas.txt
```

`"--nombre tabla1 --tipo events"` es igual a `"await orbitdb.open('tabla1', {type: 'events', AccessController: IPFSAccessController({ write: OWNER })});"`
`"--nombre tabla2 --tipo documents"` es igual a `"await orbitdb.open('tabla2', {type: 'documents' AccessController: OrbitDBAccessController({ write: OWNER })});"`


ipfs es igual a IPFSAccessController

* el acceso es inmutable solo el dueño puede escribir
* los nodos autorizados pueden escribir tambien

orbitdb es igual a OrbitDBAccessController

* solo el dueño y los nodos autorizados pueden escribir
* expone grant/revoke para dar y quitar permisos de escritura a un nodo por su id de identidad
* los nodos autorizados no pueden llamar revoke contra el dueño
* los nodos autorizados no pueden llamar revoke contra si mismos
* los nodos autorizados no pueden llamar revoke contra otros nodos autorizados
* los nodos autorizados pueden llamar a grant/revoke a otros nodos por su identidad cuando no estaban en la lista original de la creacion de la base de datos

## conceder permiso a otro nodo en el momento de la creacion de la base de datos

```bun
bun orbitdb-bd.js --nodo NODO --claves NODO.JSON --nombre tabla1 --tipo events --ac ipfs --id asdbfsdf... >> tablas.txt
```
```bun
bun orbitdb-bd.js --nodo NODO --claves NODO.JSON --nombre tabla2 --tipo documents --ac orbitdb --id asdbfsdf... >> tablas.txt
```

o a varios nodos

```bun
bun orbitdb-bd.js --nodo NODO --claves NODO.JSON --nombre tabla1 --tipo events --ac ipfs --id asdbfsdf... --id asrbfsdf... >> tablas.txt
```
```bun
bun orbitdb-bd.js --nodo NODO --claves NODO.JSON --nombre tabla2 --tipo documents --ac orbitdb --id asdbfsdf... --id asrbfsdf... >> tablas.txt
```


## ejemplo en prueba.js

```javascript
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
```
