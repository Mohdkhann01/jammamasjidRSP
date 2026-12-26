import 'dotenv/config'
import dns from 'node:dns' 
import { MongoClient } from 'mongodb'
import { dbError } from '../src/db/connection.js'
let client
try {
  const uri = process.env.MONGODB_URI
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) throw Error('Set MONGODB_URI first.')
  if (uri.startsWith('mongodb+srv://')) {
    if (process.env.MONGODB_DNS_SERVERS) dns.setServers(process.env.MONGODB_DNS_SERVERS.split(',').map(x=>x.trim()).filter(Boolean))
    const host = new URL(uri).hostname
    const records = await dns.promises.resolveSrv('_mongodb._tcp.' + host)
    console.log('Atlas SRV DNS: OK (' + records.length + ' records)')
  }
  client = new MongoClient(uri, {serverSelectionTimeoutMS: 12000})
  await client.connect()
  const db = client.db(process.env.DB_NAME || undefined)
  if (['admin','config','local','test'].includes(db.databaseName)) throw Error('Choose a dedicated database in MONGODB_URI or DB_NAME.')
  await db.command({ping:1})
  console.log('MongoDB connection: OK. Database:', db.databaseName)
} catch(e) { console.error(dbError(e)); process.exitCode=1 }
finally { await client?.close() }
