import { st8SignatureVerify } from '../../utils/st8ECDSASignature.utils'

/**
 *
 * @memberof Rest Middleware
 * @export
 * @name st8ECDSASignatureVerifyMiddleWare
 * @param {*} req
 * @param {*} res
 * @param {*} next
 */
export default async function st8ECDSASignatureVerifyMiddleWare (req, res, next) {
  let data

  const st8Sign = req.headers['x-st8-sign']

  // Retrieving data from a request
  if (req.method === 'POST') {
    data = req.body
  } else {
    data = req.query
  }

  const reqData = JSON.stringify(data)

  const isvalid = st8SignatureVerify(st8Sign, reqData)

  if (!isvalid) {
    return res.status(200).json({
      status: 'auth_failed'
    })
  }

  next()
}
