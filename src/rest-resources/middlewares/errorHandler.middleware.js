import { StatusCodes } from 'http-status-codes'
import _ from 'lodash'
import { InternalServerErrorType } from '../../libs/errorTypes'
import { getLocalizedError, isTrustedError } from '../../utils/error.utils'
import * as Errors from '../../../src/libs/errorTypes' // Adjust path as needed
import createIncident from '../../services/betterStack/createIncident.service'

/**
 *
 * @memberof Rest Middleware
 * @export
 * @name errorHandlerMiddleware
 * @param {*} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export default function errorHandlerMiddleware (err, req, res, next) {
  let errorsAreTrusted = true
  let responseStatusCode
  const responseErrors = []

  if (!(err instanceof Array)) {
    err = [err]
  }
  console.log(err, '======--------------------------------===========')
  const localizedInternalServerErrorType = getLocalizedError(InternalServerErrorType, res.__)
  console.log('insideErrorHandlerUserEnd--')
  const errorCodes = Object.values(Errors).map(error => error.errorCode)
  if (err instanceof Array && !_.isEmpty(err)) {
    err.forEach(error => {
      req?.context?.logger.error(
        (error.name || InternalServerErrorType.name) + `In ${req.path}`,
        {
          message: error.message || error.description,
          context: {
            traceId: req?.context?.traceId,
            query: req.query,
            params: req.params,
            body: req.body
          },
          fault: error.fields
        })

      if (!isTrustedError(error)) {
        errorsAreTrusted = false
      }

      responseStatusCode = error.statusCode

      const localizedError = getLocalizedError(error, res.__)

      responseErrors.push(localizedError)
    })
  } else {
    req?.context?.logger.error(
      err.name || InternalServerErrorType.name + `In ${req.path}`,
      {
        message: 'Empty errors array passed',
        context: { traceId: req?.context?.traceId }
      })
  }

  if (errorsAreTrusted) {
    res.status(responseStatusCode || StatusCodes.BAD_REQUEST).send({ data: {}, errors: responseErrors })
  } else {
    res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .send({
        data: {},
        errors: [{
          traceId: req?.context?.traceId,
          ...localizedInternalServerErrorType
        }]
      })
    if (errorCodes.includes(localizedInternalServerErrorType.errorCode)) {
      console.log('insideErrorcode--')
      createIncident()
    }
  }

  next()
}
