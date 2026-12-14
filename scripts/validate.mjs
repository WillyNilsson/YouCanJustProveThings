import { library, readRecord } from '../lib/library.mjs'
import { checkNew } from '../lib/record.mjs'
const {rows,held}=library()
if (process.argv[2]) {
  const r=readRecord(process.argv[2])
  checkNew(r,rows,process.argv[3] || r.github,held)
  console.log('Valid draft for submissions/'+r.id+'.json')
} else console.log('Validated '+rows.length+' public records. Withheld '+held.length+'.')
