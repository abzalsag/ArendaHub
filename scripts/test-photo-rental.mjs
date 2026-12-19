// Run against a disposable API and bucket. Creates test accounts and demo rentals.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const base = 'http://127.0.0.1:18087/api/v1/'
async function call(token, path, body, method = body ? 'POST' : 'GET', expected) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (body && !(body instanceof FormData) && !(body instanceof Blob)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const res = await fetch(base + path, { method, headers, body })
  if (expected) return assert.equal(res.status, expected, path)
  if (!res.ok) throw Error(path + ' ' + res.status + ' ' + await res.text())
  return res.json()
}
async function register(full_name) {
  const credentials = { email: randomUUID() + '@example.org', password: randomUUID() + 'Aa1!' }
  await call('', 'auth/register', { ...credentials, full_name })
  return (await call('', 'auth/login', credentials)).token
}
const owner = await register('Test Owner')
const renter = await register('Test Renter')
const title = 'Camera ' + randomUUID()
const form = new FormData()
form.set('listing', JSON.stringify({ title, category_id: 2, description: 'Camera for rent', city: 'Almaty', price_per_day: 1500 }))
form.set('photo', new Blob(['invalid']), 'bad.jpg')
await call(owner, 'listings', form, 'POST', 422)
const search = () => call(renter, 'search?q=' + encodeURIComponent(title))
assert.equal((await search()).length, 0)
const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const photo = new Blob([bytes], { type: 'image/png' })
form.set('photo', photo, 'camera.png')
const { id } = await call(owner, 'listings', form)
const [item] = await search()
assert.equal(item.id, id)
const pickup = 'MEGA Alma-Ata'
await call(renter, 'listings/' + id, {pickup}, 'PATCH', 403)
const pin = '43.23860,76.94530'
await call(owner, 'listings/' + id, {pickup, pin:'99,0'}, 'PATCH', 422)
await call(owner, 'listings/' + id, {pickup,pin}, 'PATCH')
const saved = await call(renter, 'listings/' + id)
assert.equal(saved.pickup, pickup)
assert.equal(saved.pin, pin)
assert.equal(saved.image, item.image)
assert.equal(saved.title, title)
const image = await fetch(base + 'images/' + item.image)
assert.deepEqual(Buffer.from(await image.arrayBuffer()), bytes)
await call(renter, 'listings/' + id + '/images', photo, 'POST', 404)
const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const calendar = () => call('', 'listings/' + id + '/availability')
assert.deepEqual((await calendar()).busy, [])
const rental = await call(renter, 'rentals', { listing_id: id, start_date: date(2), end_date: date(4) })
assert.deepEqual((await calendar()).busy, [])
const path = 'rentals/' + rental.id
const [notice] = await call(owner, 'notifications')
assert.equal(notice.rental_id, rental.id)
assert.equal(notice.renter_name, 'Test Renter')
assert.equal(notice.starts_at.slice(0,10),date(2))
assert.equal(notice.ends_at.slice(0,10),date(4))
assert.equal(notice.title,title)
assert.equal(notice.status,'pending')
assert.equal(notice.read_at,null)
assert.equal((await call(renter,'notifications')).length,0)
await call(renter, path + '/confirm', null, 'PATCH', 400)
await call(owner, path + '/confirm', null, 'PATCH')
assert.deepEqual((await calendar()).busy, [{start:date(2),end:date(4)}])
await call(renter,'rentals',{listing_id:id,start_date:date(1),end_date:date(5)},'POST',409)
assert.ok((await call(owner,'notifications'))[0].read_at)
assert.equal((await call(renter,'notifications'))[0].kind,'confirmed')
await call(owner,path+'/reject',null,'PATCH',409)
await call(renter, path + '/pay', { method: 'Kaspi', points: 0 })
for (const user of [owner, renter]) {
  const [row] = await call(user, 'rentals/me')
  assert.equal(row.id, rental.id)
  assert.equal(row.method, 'Kaspi')
}
const declined = await call(renter,'rentals',{listing_id:id,start_date:date(6),end_date:date(7)})
await call(owner,'rentals/'+declined.id+'/reject',null,'PATCH')
assert.equal((await call(renter,'notifications'))[0].kind,'rejected')
assert.deepEqual((await calendar()).busy, [{start:date(2),end:date(4)}])
const adjacent = await call(renter,'rentals',{listing_id:id,start_date:date(4),end_date:date(6)})
await call(owner,'rentals/'+adjacent.id+'/confirm',null,'PATCH')
assert.equal((await calendar()).busy.length,2)
await call(renter,'rentals/'+adjacent.id+'/cancel',null,'PATCH')
assert.deepEqual((await calendar()).busy, [{start:date(2),end:date(4)}])
console.log('Photo, availability, map, permissions, inbox, confirmation, payment and rejection passed')

// A confirmed rental invalidates only overlapping requests for this item.
const other = await register('Third Renter')
const request = (who,from,to) => call(who,'rentals',{listing_id:id,start_date:date(from),end_date:date(to)})
const answer = (row,action) => call(owner,'rentals/'+row.id+'/'+action,null,'PATCH')
const winner = await request(renter,10,13)
const identical = await request(other,10,13)
const partial = await request(other,12,15)
const adjacentRequest = await request(other,13,16)
await answer(winner,'confirm')
const inbox = await call(other,'notifications')
for (const [row,first] of [[identical,10],[partial,12]]) {
  const matches = inbox.filter(n=>n.rental_id===row.id)
  assert.equal(matches.length,1)
  assert.equal(matches[0].kind,'rejected')
  assert.deepEqual(matches[0].payload,{reason:'dates_busy',first_day:date(first),last_day:date(12)})
  assert.equal((await call(other,'rentals/'+row.id))[0].status,'rejected')
}
assert.equal((await call(other,'rentals/'+adjacentRequest.id))[0].status,'pending')
await answer(adjacentRequest,'confirm')
const a = await request(renter,18,20)
const b = await request(other,18,20)
const statuses = await Promise.all([a,b].map(async row=>(await fetch(base+'rentals/'+row.id+'/confirm',{
  method:'PATCH',headers:{Authorization:'Bearer '+owner}
})).status))
assert.deepEqual(statuses.sort(),[200,409])
const records = await call(owner,'rentals/me')
assert.deepEqual(records.filter(row=>[a.id,b.id].includes(row.id)).map(row=>row.status).sort(),['confirmed','rejected'])
console.log('Multiple overlaps, exact conflict dates, adjacent request and concurrent confirmation passed')

const cancelWinner = 'rentals/'+winner.id+'/cancel'
assert.ok((await call(renter,'rentals/'+winner.id))[0].confirmed_at)
await call(renter,cancelWinner,null,'PATCH')
await call(renter,cancelWinner,null,'PATCH',409)
const released = (await call(other,'notifications')).filter(n=>n.kind==='dates_available')
assert.equal(released.length,2)
for(const [row,start] of [[identical,10],[partial,12]]){
  assert.deepEqual(released.find(n=>n.rental_id===row.id).payload,{start:date(start),end:date(13)})
  assert.equal((await call(other,'rentals/'+row.id))[0].released,true)
}
await request(other,10,13)
await call(renter,path+'/cancel',null,'PATCH')
const [refund] = await call(owner,path)
assert.ok(refund.refunded_at && refund.confirmed_at && refund.status==='cancelled')
assert.ok(!(await calendar()).busy.some(b=>b.start===date(2)||b.start===date(10)))
console.log('Receipts, cancellation, released ranges, reapplication and demo refund passed')
