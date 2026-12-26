import { existsSync } from 'node:fs'
import { archiveMonths } from '../src/services/monthly.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { MongoClient } from 'mongodb'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { ensure } from '../src/db/connection.js'
import { credentials, hmac, random } from '../src/utils/auth.js'
import { defaults } from '../src/domain/accounts.js'

const uri = process.env.TEST_MONGODB_URI
test(
  'Express + MongoDB integration',
  { skip: uri ? false : 'Set TEST_MONGODB_URI for integration tests' },
  async (t) => {
    const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000 })
    // Every run owns its unique temporary database. Never run cleanup on a supplied database name.
    const db = client.db('sjm_qa_' + random(10) + '_test')
    t.after(async () => {
      await db.dropDatabase()
      await client.close()
    })
    await ensure(db)
    const origin = 'http://localhost:5000'
    const login = { name: 'test-admin', password: random(20) }
    const viewer = { name: 'test-viewer', password: random(20) }
    await db
      .collection('users')
      .insertOne({ _id: login.name, active: true, role: 'admin', ...(await credentials(login.password)) })
    const config = {
      APP_URL: origin,
      RAZORPAY_KEY_ID: 'rzp_test_fixture',
      RAZORPAY_KEY_SECRET: random(),
      RAZORPAY_WEBHOOK_SECRET: random(),
      WA_VERSION: 'v23.0',
      WA_NUMBER_ID: '1111',
      WA_TEMPLATE: 'test_document',
      WA_LANGUAGE: 'en_US',
      WA_TOKEN: random(),
    }
    const payment = {
      id: 'pay_TEST001',
      order_id: 'order_TEST001',
      captured: true,
      amount: 20125,
      currency: 'INR',
      status: 'captured',
      created_at: 1748000000,
    }
    let media = 0,
      messages = 0,
      remotePayment = payment
    const transport = async (url, opts) => {
      if (url === 'https://api.razorpay.com/v1/orders') {
        const input = JSON.parse(opts.body)
        assert.equal(input.currency, 'INR')
        assert.equal(input.amount, 20125)
        return Response.json({ id: payment.order_id, amount: input.amount, currency: 'INR' })
      }
      if (url.endsWith('payments/' + payment.id)) return Response.json(remotePayment)
      if (url.endsWith('/media')) {
        assert.equal(opts.body.get('file').type, 'application/pdf')
        media++
        return Response.json({ id: 'test-id' })
      }
      if (url.endsWith('/messages')) {
        const message = JSON.parse(opts.body)
        assert.equal(message.type, 'template')
        assert.equal(message.template.components[0].parameters[0].document.id, 'test-id')
        assert.equal(message.to, '919000000000')
        messages++
        return Response.json({ messages: [{ id: 'wamid.test' }] })
      }
      throw new Error('Unexpected external URL')
    }
    const app = createApp(db, config, transport)
    const admin = request.agent(app),
      op = request.agent(app),
      anon = request(app)
    const post = (agent, path, body) =>
      agent
        .post('/api/' + path)
        .set('Origin', origin)
        .set('X-SJM', '1')
        .send(body)
    const get = (agent, path) => agent.get('/api/' + path)
    const pub = async (q = '') => (await get(anon, 'public' + q).expect(200)).body
    const example = {
      fund: 'masjid',
      type: 'income',
      amount: '1000.35',
      party: 'QA-PERSON',
      phone: '9000000000',
      purpose: 'QA-CHANDA',
      mode: 'Cash',
      when: '2025-01-31T15:10',
      note: '=SUM(1,2)',
      requestId: randomUUID(),
    }
    let receipt
    await t.test('Protected endpoints, request origin and login', async () => {
      for (const page of ['staff', 'users', 'entries', 'export', 'entries/any/pdf'])
        await get(anon, page).expect(401)
      await post(anon, 'entries', example).expect(401)
      await post(anon, 'settings', defaults).expect(401)
      await anon.post('/api/login').send(login).expect(403)
      await post(anon, 'login', { ...login, password: random() }).expect(401)
      const result = await post(admin, 'login', login).expect(200)
      assert.equal(result.body.role, 'admin')
      assert.match(result.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/)
      assert.deepEqual((await pub()).report.all, { income: 0, expense: 0, balance: 0 })
    })
    await t.test('Viewer permissions and revocation', async () => {
      await post(admin, 'users', viewer).expect(200)
      await post(op, 'login', viewer).expect(200)
      for (const route of ['entries', 'rentals?fund=masjid', 'staff', 'users'])
        await get(op, route).expect(403)
      await get(op, 'activity').expect(200)
      await post(op, 'entries', example).expect(403)
      await post(op, 'rentals', { action: 'add' }).expect(403)
      await post(op, 'users', login).expect(403)
      await post(op, 'settings', defaults).expect(403)
      await post(op, 'entries/test/void', { reason: 'Test' }).expect(403)
      await post(admin, 'users', { name: viewer.name, active: false }).expect(200)
      await get(op, 'staff').expect(401)
    })
    await t.test('All four ledgers and idempotency under repeated requests', async () => {
      const results = await Promise.all([post(admin, 'entries', example), post(admin, 'entries', example)])
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 201])
      receipt = results[0].body.id
      assert.equal(receipt, results[1].body.id)
      await post(admin, 'entries', { ...example, amount: '1500' }).expect(409)
      for (const [fund, type, amount] of [
        ['masjid', 'expense', '60.15'],
        ['madrasa', 'income', '20'],
        ['madrasa', 'expense', '5'],
      ]) {
        await post(admin, 'entries', {
          ...example,
          amount,
          type,
          fund,
          requestId: randomUUID(),
          when: '2025-02-01T00:01',
        }).expect(201)
      }
      assert.equal(media, 0)
      const data = await pub()
      assert.deepEqual(data.report.masjid, { income: 100035, expense: 6015, balance: 94020 })
      assert.deepEqual(data.report.madrasa, { income: 2000, expense: 500, balance: 1500 })
      assert.equal(data.report.all.balance, 95520)
      assert.equal((await pub('?from=2025-02-01&to=2025-02-01')).report.all.balance, -4515)
      assert.doesNotMatch(JSON.stringify(data), /QA-PERSON|QA-CHANDA|9000000000|requestId|SUM|token|salt/)
      await post(admin, 'entries', { ...example, mode: 'Razorpay' }).expect(400)
      await post(admin, 'entries', { ...example, party: { $regex: '.*' } }).expect(400)
    })
    await t.test('Receipt PDF, exact search, safe CSV and void history', async () => {
      const { body } = await get(admin, 'entries/' + receipt + '/pdf')
        .expect(200)
        .expect('Content-Type', /pdf/)
      assert.equal(body.subarray(0, 5).toString(), '%PDF-')
      const rows = await get(admin, 'entries?search=' + receipt).expect(200)
      assert.equal(rows.body.count, 1)
      const csv = await get(admin, 'export?fund=masjid').expect(200)
      assert.match(csv.text, /"'=SUM\(1,2\)"/)
      await post(admin, 'entries/' + receipt + '/void', { reason: 'Duplicate voucher' }).expect(200)
      await post(admin, 'entries/' + receipt + '/void', { reason: 'Again' }).expect(409)
      assert.equal((await pub()).report.all.balance, -4515)
      assert.equal((await get(admin, 'entries?status=void')).body.items[0].voidBy, login.name)
    })
    await t.test('Hiding expenses also hides the balance, without changing the private report', async () => {
      await post(admin, 'settings', { ...defaults, showFunds: false, showExpense: false }).expect(200)
      const data = await pub()
      assert.deepEqual(data.report.all, { income: 2000 })
      assert.doesNotMatch(JSON.stringify(data.report), /expense|balance|masjid|madrasa/)
      assert.equal((await get(admin, 'staff')).body.report.masjid.expense, 6015)
      await post(admin, 'settings', { ...defaults, showMonths: false }).expect(200)
      assert.deepEqual((await pub()).report.months, [])
      assert.deepEqual((await pub('?from=2025-04-01')).report.all, (await pub()).report.all)
      await post(admin, 'settings', defaults).expect(200)
    })
    await t.test('Manual WhatsApp sharing never calls Meta, even with credentials', async () => {
      const entry = { ...example, consent: true, requestId: randomUUID() }
      const row = (await post(admin, 'entries', entry).expect(201)).body
      assert.equal(row.delivery, 'manual')
      await post(admin, 'entries', entry).expect(200)
      await post(admin, 'entries/' + row.id + '/send', {}).expect(409)
      assert.equal(media, 0)
      assert.equal(messages, 0)
    })
    const order = {
      amount: '201.25',
      party: 'Test payer',
      phone: '9000000000',
      purpose: 'Chanda',
      fund: 'madrasa',
    }
    const webhook = (data, sig = hmac(config.RAZORPAY_WEBHOOK_SECRET, JSON.stringify(data))) =>
      anon
        .post('/api/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', sig)
        .send(data)
    let captured
    await t.test('Razorpay opt-in, callback verification, capture and duplicate webhooks', async () => {
      await post(anon, 'payments/order', order).expect(403)
      await post(admin, 'settings', { ...defaults, takeDonations: true }).expect(200)
      const o = (await post(anon, 'payments/order', order).expect(200)).body
      const callback = {
        token: o.token,
        razorpay_order_id: o.orderId,
        razorpay_payment_id: payment.id,
        razorpay_signature: hmac(config.RAZORPAY_KEY_SECRET, o.orderId + '|' + payment.id),
      }
      await post(anon, 'payments/verify', { ...callback, razorpay_signature: random() }).expect(403)
      await post(anon, 'payments/verify', { ...callback, token: random() }).expect(403)
      remotePayment = { ...payment, status: 'authorized', captured: false }
      await post(anon, 'payments/verify', callback).expect(409)
      remotePayment = { ...payment, amount: 100 }
      await post(anon, 'payments/verify', callback).expect(409)
      remotePayment = payment
      const before = (await pub()).report.all.income
      const event = { event: 'payment.captured', payload: { payment: { entity: payment } } }
      await webhook(event, random()).expect(403)
      await webhook(event).expect(204)
      await webhook(event).expect(204)
      const result = await post(anon, 'payments/verify', callback).expect(200)
      captured = result.body.id
      assert.equal(result.body.phone, undefined)
      assert.equal((await pub()).report.all.income - before, 20125)
      await post(admin, 'entries/' + captured + '/void', { reason: 'Bad request' }).expect(409)
      await post(anon, 'payments/receipt', { id: o.orderId, token: random() }).expect(403)
      await post(anon, 'payments/receipt', { id: o.orderId, token: o.token })
        .expect(200)
        .expect('Content-Type', /pdf/)
    })
    await t.test('Partial refund recorded once in the original fund', async () => {
      const before = (await pub()).report.madrasa.expense
      const event = {
        event: 'refund.processed',
        payload: {
          refund: {
            entity: {
              id: 'rfnd_TEST001',
              payment_id: payment.id,
              status: 'processed',
              currency: 'INR',
              created_at: 1748000050,
              amount: 1000,
            },
          },
        },
      }
      await webhook(event).expect(204)
      await webhook(event).expect(204)
      assert.equal((await pub()).report.madrasa.expense - before, 1000)
      assert.equal((await get(admin, 'entries?search=rfnd_TEST001')).body.items[0].originalId, captured)
    })
    const account = async (fund = 'masjid') => (await get(admin, 'rentals?fund=' + fund).expect(200)).body[0]
    const mutate = (b) => post(admin, 'rentals', { requestId: randomUUID(), fund: 'masjid', ...b })
    const add = { action: 'add', name: 'Test chairs', stock: '3', rate: '15.25', basis: 'day' }
    const issue = {
      action: 'issue',
      qty: '2',
      rate: '15.25',
      basis: 'day',
      party: 'QA renter',
      phone: example.phone,
      address: 'private address',
      note: 'private note',
      start: '2025-01-01',
      due: '2025-01-02',
    }
    await t.test(
      'Both registers isolate stock, freeze prices, prevent concurrent over-issue and count inclusive days',
      async () => {
        await mutate(add).expect(201)
        await mutate({ ...add, fund: 'madrasa' }).expect(201)
        const it = await account()
        const itemId = it._id
        await mutate({ ...issue, itemId, version: it.version, qty: '4' }).expect(409)
        await mutate({ ...issue, itemId, version: it.version, fund: 'madrasa' }).expect(409)
        const out = await Promise.all([1, 2].map(() => mutate({ ...issue, itemId, version: it.version })))
        assert.deepEqual(out.map((x) => x.status).sort(), [200, 409])
        const assigned = await account()
        const loanId = assigned.loans[0].id
        assert.equal(assigned.available, 1)
        assert.equal((await account('madrasa')).available, 3)
        await mutate({
          ...add,
          action: 'edit',
          itemId,
          version: assigned.version,
          active: true,
          stock: 1,
        }).expect(400)
        await mutate({
          ...add,
          action: 'edit',
          itemId,
          version: assigned.version,
          active: true,
          rate: '21',
        }).expect(200)
        const edited = await account()
        assert.equal(edited.rate, 2100)
        assert.equal(edited.loans[0].rate, 1525)
        await mutate({ action: 'extend', itemId, loanId, version: edited.version, due: '2025-01-10' }).expect(
          200
        )
        await mutate({
          action: 'return',
          itemId,
          loanId,
          version: (await account()).version,
          returned: '2025-01-02',
        }).expect(200)
        const closed = await account()
        assert.equal(closed.available, 3)
        assert.equal(closed.loans[0].charge, 6100)
        const before = (await pub()).report.masjid.income
        const rent = {
          action: 'pay',
          itemId,
          loanId,
          version: closed.version,
          amount: '15.50',
          mode: 'Cash',
          when: '2025-01-01T12:01',
          requestId: randomUUID(),
        }
        await mutate({ ...rent, amount: '62' }).expect(409)
        const paid = (await mutate(rent).expect(200)).body.entry
        assert.match(paid.id, /^MSR-/)
        assert.equal((await mutate(rent).expect(200)).body.entry.id, paid.id)
        assert.equal((await account()).loans[0].outstanding, 4550)
        assert.equal((await pub()).report.masjid.income - before, 1550)
        const result = (await post(anon, 'verify', { id: paid.id.toLowerCase() }).expect(200)).body
        assert.equal(result.party, issue.party)
        assert.equal(result.paise, 1550)
        assert.equal(result.when, rent.when)
        assert.doesNotMatch(JSON.stringify(result), /private address|private note|phone|consent|9000000000/)
        await post(anon, 'verify', { id: paid.id.slice(0, -1) }).expect(400)
        await post(admin, 'entries/' + paid.id + '/void', { reason: 'Correct test' }).expect(200)
        assert.equal((await post(anon, 'verify', { id: paid.id })).body.status, 'void')
        assert.equal((await account()).loans[0].outstanding, 6100)
      }
    )
    await t.test(
      'Guest rental payment accepts a custom amount, rejects overpayment, updates the correct ledger and handles refunds',
      async () => {
        const it = await account('madrasa')
        const rentalId = randomUUID()
        await mutate({
          ...issue,
          itemId: it._id,
          requestId: rentalId,
          version: it.version,
          fund: 'madrasa',
          qty: '1',
          rate: '225',
          basis: 'fixed',
        }).expect(200)
        const b = { ...order, rentalId, anonymous: true }
        await post(anon, 'payments/order', { ...b, amount: '225.01' }).expect(409)
        await post(anon, 'payments/order', { ...b, phone: '' }).expect(400)
        await post(anon, 'payments/order', { ...b, party: '' }).expect(400)
        payment.order_id = 'order_TEST002'
        payment.id = 'pay_TEST002'
        const before = (await pub()).report.madrasa.income
        const o = (await post(anon, 'payments/order', b).expect(200)).body
        await post(anon, 'payments/order', b).expect(409)
        const payload = {
          token: o.token,
          razorpay_order_id: o.orderId,
          razorpay_payment_id: payment.id,
          razorpay_signature: hmac(config.RAZORPAY_KEY_SECRET, o.orderId + '|' + payment.id),
        }
        const e = (await post(anon, 'payments/verify', payload).expect(200)).body
        assert.match(e.id, /^MDR-/)
        assert.equal((await account('madrasa')).loans[0].outstanding, 2375)
        assert.equal((await pub()).report.madrasa.income - before, 20125)
        await webhook({
          event: 'refund.processed',
          payload: {
            refund: {
              entity: {
                id: 'rfnd_TEST002',
                payment_id: payment.id,
                status: 'processed',
                currency: 'INR',
                created_at: 1748000050,
                amount: 1000,
              },
            },
          },
        }).expect(204)
        assert.equal((await account('madrasa')).loans[0].outstanding, 3375)
        const visible = (await get(anon, 'activity')).body
        assert.equal(visible.rentals.madrasa[0].loans[0].outstanding, 3375)
        assert.doesNotMatch(
          JSON.stringify(visible),
          /9000000000|private note|private address|paymentId|MSR-|MDR-|TEST002/
        )
        assert.equal(visible.items.find((e) => e.purpose.startsWith('Rent')).party, '—')
      }
    )
    await t.test(
      'Only logged-in readers get published PDF and CSV files. Disabling a reader revokes both.',
      async () => {
        const links = [
          'report/pdf?fund=masjid',
          'report/csv?kind=monthly',
          'report/csv?kind=entries',
          'report/csv?kind=rentals',
          'report/csv?kind=stock',
        ]
        for (const link of links) await get(anon, link).expect(401)
        await post(admin, 'users', { name: viewer.name, active: true }).expect(200)
        await post(op, 'login', viewer).expect(200)
        await get(op, 'staff/report/pdf').expect(403)
        await get(op, 'export').expect(403)
        await post(admin, 'settings', { ...defaults, showNames: false }).expect(200)
        for (const link of links) {
          const file = await get(op, link).expect(200)
          if (link.includes('pdf')) assert.equal(file.body.subarray(0, 5).toString(), '%PDF-')
          else {
            assert.match(file.type, /csv/)
            assert.doesNotMatch(file.text, /9000000000|QA-PERSON|QA renter|private note|address|MSR-|MDR-/)
          }
        }
        await post(admin, 'settings', { ...defaults, showMonths: false }).expect(200)
        for (const link of links.slice(1)) await get(op, link).expect(403)
        await get(op, 'report/pdf?from=2025-02-01').expect(403)
        assert.equal((await get(anon, 'activity')).body.visible, false)
        await post(admin, 'users', { name: viewer.name, active: false }).expect(200)
        for (const link of links) await get(op, link).expect(401)
        await post(admin, 'settings', defaults).expect(200)
      }
    )
    await t.test(
      'Archived monthly PDF, duplicate requests, fund-specific PDFs and backdated correction',
      async () => {
        const path = 'staff/report/pdf?from=2025-01-01&to=2025-01-31'
        await archiveMonths(db, config)
        const first = await get(admin, path).expect(200)
        const again = await get(admin, path).expect(200)
        assert.deepEqual(first.body, again.body)
        assert.equal(await db.collection('monthlyPDFs').countDocuments({ _id: '2025-01' }), 1)
        await post(admin, 'entries', { ...example, requestId: randomUUID() }).expect(201)
        const revised = await get(admin, path).expect(200)
        assert.notDeepEqual(revised.body, first.body)
        for (const fund of ['masjid', 'madrasa'])
          for (const type of ['income', 'expense'])
            await get(admin, path + '&fund=' + fund + '&type=' + type)
              .expect('Content-Type', /pdf/)
              .expect(200)
      }
    )
    await t.test(
      'All 16 entry pages available with compiled assets',
      { skip: !existsSync(new URL('../../frontend/dist/index.html', import.meta.url)) },
      async () => {
        for (const slug of [
          'index',
          'verify',
          'admin',
          'reports',
          'masjid',
          'madrasa',
          'settings',
          'login',
          'donate',
          'receipts',
          ...['masjid', 'madrasa'].flatMap((f) => ['income', 'expense', 'rentals'].map((k) => f + '-' + k)),
        ]) {
          const res = await anon.get('/' + slug + '.html').expect(200)
          assert.match(res.text, new RegExp('data-page="' + slug + '"'))
          assert.match(res.text, /src="\/assets\//)
        }
        await anon.get('/.env').expect(404)
      }
    )

    await t.test('Sign out, rotate password and invalidate old sessions', async () => {
      await post(admin, 'logout', {}).expect(200)
      await get(admin, 'staff').expect(401)
      await post(admin, 'login', login).expect(200)
      await post(admin, 'password', { current: login.password, password: random(20) }).expect(200)
      await get(admin, 'staff').expect(401)
      await post(admin, 'login', login).expect(401)
    })
  }
)
