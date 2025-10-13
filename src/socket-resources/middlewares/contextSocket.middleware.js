import { v4 as uuid } from 'uuid'
import models, { sequelize } from '../../db/models'
import Logger from '../../libs/logger'
import responseValidationSocketMiddleware from './responseValidationSocket.middleware'

const transactionStatuses = ['commit', 'rollback']
/**
 * A Socket Request Data type
 * @typedef {Object} SocketRequestData
 * @property {Object} payload
 * @property {SocketContext} context
 */

/**
 * A Socket Request Response Schema
 * @typedef {Object} SocketSchemas
 * @property {import('ajv').ValidateFunction} request
 * @property {import('ajv').ValidateFunction} response
 */

/**
 * A Socket Context Data type
 * @typedef {Object} SocketContext
 * @property {import('socket.io').Socket} socket
 * @property {string} traceId
 * @property {import('sequelize')} sequelize
 * @property {Object} dbModels
 * @property {Logger} logger
 * @property {SocketSchemas} schemas
 */

/**
 *
 *
 * @export
 * @param {import('socket.io').Socket} socket
 * @param {SocketSchemas} socketSchemas
 * @return {*}
 */
export default function contextSocketMiddleware (socket, socketSchemas = {}, automaticTransaction = false) {
  return async function (args, next) {
    const [event, payload, callback] = args

    const context = {}
    context.schemas = socketSchemas[event] || {}
    context.socket = socket
    context.msgTimeStamp = Date.now()
    context.traceId = uuid()
    context.sequelize = sequelize
    context.dbModels = models
    context.logger = Logger
    if (automaticTransaction) {
      context.sequelizeTransaction = await sequelize.transaction()

      const onFinish = async (err) => {
        try {
          if (~transactionStatuses.indexOf(context.sequelizeTransaction.finished)) return

          if (err) {
            await context.sequelizeTransaction.rollback()
            return
          }

          await context.sequelizeTransaction.commit()
        } catch (error) {
          Logger.error('Socket transaction finalize failed', { error })
        }
      }

      socket.once('disconnect', () => onFinish(new Error('Socket disconnected')))
      socket.once('error', onFinish)
    }

    args[1] = { payload, context }
    args[2] = responseValidationSocketMiddleware.bind(null, context, event, callback)
    next()
  }
}
