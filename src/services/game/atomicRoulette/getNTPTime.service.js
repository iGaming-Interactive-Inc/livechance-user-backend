import ServiceBase from '../../../libs/serviceBase'
import ntpClient from 'ntp-client'

/**
 * Service: GetNTPTimeService
 * Keeps accurate UTC time synced from NTP servers.
 * Re-syncs every 2 minutes in background.
 */
export default class GetNTPTimeService extends ServiceBase {
  async run () {
    try {
      // If already initialized, return the current synced time instantly
      if (GetNTPTimeService._isInitialized) {
        return GetNTPTimeService._getSyncedTime()
      }

      // Initialize and start periodic NTP sync
      await GetNTPTimeService._initialize()
      return GetNTPTimeService._getSyncedTime()
    } catch (error) {
      this.addError('NTP_SYNC_ERROR', error.message)
    }
  }

  // ---------------- INTERNALS ---------------- //

  static async _initialize () {
    if (GetNTPTimeService._initPromise) return GetNTPTimeService._initPromise

    GetNTPTimeService._initPromise = (async () => {
      await GetNTPTimeService._syncTime()

      // 🔁 Re-sync every 2 minutes (120,000 ms)
      GetNTPTimeService._resyncIntervalId = setInterval(
        GetNTPTimeService._syncTime,
        2 * 60 * 1000
      )

      GetNTPTimeService._isInitialized = true
    })()

    return GetNTPTimeService._initPromise
  }

  static _getTimeFromNTP () {
    return new Promise((resolve, reject) => {
      ntpClient.getNetworkTime('pool.ntp.org', 123, (err, date) => {
        if (err) return reject(err)
        resolve(date)
      })
    })
  }

  static async _syncTime () {
    try {
      const utcTime = await GetNTPTimeService._getTimeFromNTP()

      // Record baseline time and precise high-resolution timer
      GetNTPTimeService._baseUtcTime = utcTime
      GetNTPTimeService._baseHrTime = process.hrtime()

      // Optional: log sync (safe to remove)
      // console.log(`[NTP] Synced successfully: ${utcTime.toISOString()}`)
    } catch (err) {
      console.error('[NTP] Sync failed:', err.message)
    }
  }

  static _getSyncedTime () {
    if (!GetNTPTimeService._baseUtcTime || !GetNTPTimeService._baseHrTime) {
      // Fallback to system time if NTP not ready yet
      return { utcTime: new Date(), source: 'system' }
    }

    const hrTimeDiff = process.hrtime(GetNTPTimeService._baseHrTime)
    const diffMs = (hrTimeDiff[0] * 1000) + (hrTimeDiff[1] / 1e6)

    return {
      utcTime: new Date(GetNTPTimeService._baseUtcTime.getTime() + diffMs),
      source: 'ntp'
    }
  }
}

// ---------------- STATIC FIELDS ---------------- //
GetNTPTimeService._isInitialized = false
GetNTPTimeService._initPromise = null
GetNTPTimeService._resyncIntervalId = null
GetNTPTimeService._baseUtcTime = null
GetNTPTimeService._baseHrTime = null
