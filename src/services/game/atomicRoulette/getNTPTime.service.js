import ServiceBase from '../../../libs/serviceBase'
import ntpClient from 'ntp-client'

let baseUtcTime = null // in milliseconds
let baseHrTime = null // process.hrtime.bigint()

// Sync from NTP server
async function syncAtomicTime () {
  return new Promise((resolve, reject) => {
    ntpClient.getNetworkTime('pool.ntp.org', 123, (err, date) => {
      if (err) return reject(err)

      baseUtcTime = date.getTime()
      baseHrTime = process.hrtime.bigint()
      console.log('[NTP SYNCED] UTC:', new Date(baseUtcTime).toISOString())
      resolve()
    })
  })
}

// Start sync and schedule periodic resync
async function startNtpSync () {
  try {
    await syncAtomicTime()
    setInterval(() => {
      syncAtomicTime().catch(err => {
        console.error('[NTP RESYNC ERROR]', err.message)
      })
    }, 3600_000)
  } catch (err) {
    console.error('[NTP INIT ERROR]', err.message)
  }
}

// Immediately initiate NTP time syncing
startNtpSync()

// Function to get current NTP-based UTC time
export const getPreciseUtcTime = () => {
  if (!baseUtcTime || !baseHrTime) return null

  const currentHr = process.hrtime.bigint()
  const elapsedMs = Number(currentHr - baseHrTime) / 1_000_000
  const nowUtc = baseUtcTime + elapsedMs

  return {
    timestamp: nowUtc,
    ntpTime: new Date(nowUtc).toISOString()
  }
}

// If you want to use this as a service as well (optional)
export default class GetNTPTimeService extends ServiceBase {
  async run () {
    const time = getPreciseUtcTime()
    if (!time) throw new Error('NTP time not ready yet')
    return time
  }
}
