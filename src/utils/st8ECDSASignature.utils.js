import rs from 'jsrsasign'
import rsu from 'jsrsasign-util'

export const st8GenerateSign = (requestData) => {
  const privPem = rsu.readFile('ec.key')
  const privKey = rs.KEYUTIL.getKey(privPem)

  const sign = new rs.KJUR.crypto.Signature({ alg: 'SHA256withECDSA' })
  sign.init(privKey)

  const signHex = sign.signString(requestData)
  const signB64 = rs.hextob64(signHex)

  return signB64
}

export const st8SignatureVerify = (signB64, requestData) => {
  const pubPem = rsu.readFile('ec.pub')
  const pubKey = rs.KEYUTIL.getKey(pubPem)

  const signatureToVerify = rs.b64nltohex(signB64)
  const signPub = new rs.KJUR.crypto.Signature({ alg: 'SHA256withECDSA' })

  signPub.init(pubKey)
  signPub.updateString(requestData)

  const isValid = signPub.verify(signatureToVerify)

  return isValid
}
