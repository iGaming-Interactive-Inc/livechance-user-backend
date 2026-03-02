import fs from 'fs'
import path from 'path'
import winston from 'winston'
import config from '../configs/app.config'

const { combine, timestamp, label, printf, colorize } = winston.format

const isProduction = config.get('env') === 'production' || process.env.NODE_ENV === 'staging'

/**
 * Bounded JSON serializer - avoids util.inspect() which can take 10-50ms
 * on large Sequelize model instances due to circular reference traversal.
 */
function safeStringify (obj, maxLen = 2000) {
  if (obj === null || obj === undefined) return String(obj)
  if (typeof obj !== 'object') return String(obj)
  try {
    const str = JSON.stringify(obj)
    return str.length > maxLen ? str.slice(0, maxLen) + '...(truncated)' : str
  } catch {
    return '[Circular or non-serializable]'
  }
}

const transports = []

// File transports only in non-production (synchronous disk I/O blocks event loop)
if (!isProduction) {
  const logDir = 'logs'
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir)
  }
  transports.push(
    new winston.transports.File({ filename: path.join(logDir, 'error.log'), level: 'error', handleExceptions: true }),
    new winston.transports.File({ filename: path.join(logDir, 'combined.log'), handleExceptions: true })
  )
}

// Console transport always (in production, container log drivers handle routing)
transports.push(new winston.transports.Console({
  handleExceptions: true
}))

const customFormat = printf((info) => {
  let msg = `Process: ${process.pid} ${info.timestamp} [${info.label}] ${info.level}: `
  info = typeof info.message === 'object' ? info.message : info

  msg += info.logTitle ? `${info.logTitle} Message: ${info.message || 'No Message'} ` : info.message || 'No Message '
  msg += info.class ? `class: ${safeStringify(info.class)} ` : ''
  msg += info.context ? `context: ${safeStringify(info.context)} ` : ''
  msg += info.metadata ? `metadata: ${safeStringify(info.metadata)} ` : ''
  msg += info.exceptionBacktrace ? `exceptionBacktrace: ${safeStringify(info.exceptionBacktrace)} ` : ''
  msg += info.fault ? `fault: ${safeStringify(info.fault)} ` : ''
  return msg
})

const format = combine(
  colorize(),
  label({ label: config.get('app.name') }),
  timestamp(),
  customFormat
)

const winstonLogger = winston.createLogger({ level: config.get('log_level') || 'info', transports: transports, exitOnError: false, format })

export default winstonLogger
