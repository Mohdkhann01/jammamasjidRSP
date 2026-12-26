import dns from 'node:dns'
import { MongoClient } from 'mongodb'
import { defaults } from '../domain/accounts.js'
export async function openDb(uri, dbName) {
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) throw Error('Set MONGODB_URI first.')
  if (process.env.MONGODB_DNS_SERVERS && uri.startsWith("mongodb+srv://")) {
    dns.setServers(process.env.MONGODB_DNS_SERVERS.split(",").map(x => x.trim()).filter(Boolean))
  }
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 12000,
    connectTimeoutMS: 12000,
    maxPoolSize: 25,
  })
  try {
    await client.connect()
    const db = client.db(dbName || undefined)
    if (['admin', 'config', 'local', 'test'].includes(db.databaseName))
      throw Error('Choose a dedicated database in MONGODB_URI or DB_NAME.')
    await ensure(db)
    return { db, client }
  } catch (e) {
    await client.close()
    throw e
  }
}
export async function ensure(db) {
  const entries = db.collection('entries')
  await Promise.all([
    entries.createIndex({ id: 1 }, { unique: true }),
    entries.createIndex({ key: 1 }, { unique: true }),
    entries.createIndex({ rentalId: 1, status: 1 }, { sparse: true }),
    entries.createIndex({ itemId: 1 }, { sparse: true }),
    db.collection('inventory').createIndex({ fund: 1, name: 1 }, { unique: true }),
    db.collection('inventory').createIndex({ 'loans.id': 1 }, { sparse: true, unique: true }),
    entries.createIndex({ status: 1, when: -1, fund: 1, type: 1 }),
    entries.createIndex({ fund: 1, type: 1, when: -1 }),
    entries.createIndex({ paymentId: 1 }, { unique: true, sparse: true }),
    ...['sessions', 'limits', 'orders'].map((name) =>
      db.collection(name).createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 })
    ),
    db.collection('config').updateOne({ _id: 'settings' }, { $setOnInsert: defaults }, { upsert: true }),
  ])
}
export async function settings(db) {
  const cfg = await db.collection('config').findOne({ _id: 'settings' })
  return Object.fromEntries(Object.keys(defaults).map((k) => [k, cfg[k] ?? defaults[k]]))
}

export function dbError(e) {
  const message = String(e?.message || '')
  if (/querySrv|queryTxt|ECONNREFUSED.*_mongodb|ENOTFOUND.*_mongodb/i.test(message))
    return 'Atlas DNS lookup failed. Check the cluster hostname, run npm run db:check, and try MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8 in backend/.env if your network permits public DNS. Alternatively use the standard non-SRV connection string supplied by Atlas.'
  if (/authentication failed|bad auth/i.test(message) || e?.code === 18)
    return 'MongoDB authentication failed. Check the database user, password, and URL encoding.'
  if (/server selection|ECONNREFUSED|ETIMEDOUT|TLS|SSL/i.test(message) || e?.name === 'MongoServerSelectionError')
    return 'MongoDB unreachable. For Atlas check Network Access, cluster status and firewall; for local MongoDB start its service. Run npm run db:check.'
  return e?.name === 'Error' && /^(Set MONGODB_URI|Choose a dedicated|Run npm run setup|APP_URL|Invalid proxy)/.test(message) ? message : `Operation failed (${e?.name || 'Error'}${typeof e?.code === 'number' ? ', code '+e.code : ''}). Check database permissions and configuration.`
}
