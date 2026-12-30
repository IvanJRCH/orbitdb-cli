// identidad.mjs — exportar / importar la identidad del nodo en un JSON
//
// Uso:
//   import { startOrbitDB, stopOrbitDB } from '@orbitdb/liftoff'
//   import { exportarIdentidad, importarIdentidad } from './identidad.mjs'
//
//   const orbitdb = await startOrbitDB({ directory: './database2' })
//   await exportarIdentidad(orbitdb, 'identidad.json')
//
//   // En otra PC / directorio:
//   const orbitdb = await startOrbitDB({ directory: './database2' })
//   const identidad = await importarIdentidad(orbitdb, 'identidad.json')
//   await stopOrbitDB(orbitdb)
//   const orbitdb2 = await startOrbitDB({ directory: './database2', identity: identidad })

import fs from 'node:fs/promises'
import { IPFSBlockStorage } from '@orbitdb/core'
import { privateKeyFromRaw, publicKeyFromRaw } from '@libp2p/crypto/keys'
import * as Block from 'multiformats/block'
import * as dagCbor from '@ipld/dag-cbor'
import { sha256 } from 'multiformats/hashes/sha2'
import { base58btc } from 'multiformats/bases/base58'
import { toString as u8aToString, fromString as u8aFromString } from 'uint8arrays'

const calcularHash = async (datos) => {
  const { cid, bytes } = await Block.encode({
    value: {
      id: datos.id,
      publicKey: datos.publicKey,
      signatures: datos.signatures,
      type: datos.type
    },
    codec: dagCbor,
    hasher: sha256
  })
  return { hash: cid.toString(base58btc), bytes: Uint8Array.from(bytes) }
}

/** Guarda la identidad de `orbitdb` (con su clave privada) en un JSON. */
export const exportarIdentidad = async (orbitdb, archivo = './identidad.json') => {
  const { id, publicKey, signatures, type } = orbitdb.identity
  const privateKeyHex = u8aToString((await orbitdb.keystore.getKey(id)).raw, 'base16')
  await fs.writeFile(archivo, JSON.stringify({ id, publicKey, signatures, type, privateKeyHex }, null, 2))
  console.log('Identidad exportada:', id, '->', archivo)
  return id
}

/** Instala en `orbitdb` la identidad del JSON y devuelve el objeto identidad. */
export const importarIdentidad = async (orbitdb, archivo = './identidad.json') => {
  const datos = JSON.parse(await fs.readFile(archivo, 'utf8'))
  const clavePrivada = privateKeyFromRaw(u8aFromString(datos.privateKeyHex, 'base16'))
  const { hash, bytes } = await calcularHash(datos)

  await orbitdb.keystore.addKey(datos.id, { privateKey: clavePrivada.raw })
  const storage = await IPFSBlockStorage({ ipfs: orbitdb.ipfs, pin: true })
  await storage.put(hash, bytes)

  const identidad = {
    id: datos.id,
    publicKey: datos.publicKey,
    signatures: datos.signatures,
    type: datos.type,
    hash,
    bytes,
    sign: async (_id, data) => u8aToString(await clavePrivada.sign(data), 'base16'),
    verify: async (sig, publicKey, data) => {
      const clavePublica = publicKeyFromRaw(u8aFromString(publicKey, 'base16'))
      return clavePublica.verify(data, u8aFromString(sig, 'base16'))
    }
  }
  console.log('Identidad importada:', identidad.id)
  return identidad
}
