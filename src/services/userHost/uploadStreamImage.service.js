import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import AWS from 'aws-sdk'
import { s3FileUpload } from '../../utils/s3ImageUpload'
import { v4 as uuid } from 'uuid'
import config from '../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    imageFile: { type: 'object' }
  },
  required: ['imageFile']
}
const constraints = ajv.compile(schema)

/**
 * Provides service for the updating user profile photo functionality
 * @export
 * @class UploadStreamProfileService
 * @extends {ServiceBase}
 */
export default class UploadStreamProfileService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const { imageFile } = this.args

    const file = imageFile
    const bucketName = config.get('aws.s3.stream_bucket_name')
    const originalName = file.originalname.split('.')[0]
    let fileName = `${originalName}_${userId}_${uuid()}.${file.mimetype.split('/')[1]}`
    fileName = fileName.split(' ').join('')

    // Configuring AWS S3 object
    AWS.config.update({
      accessKeyId: config.get('aws.s3.access_key_id') || null,
      secretAccessKey: config.get('aws.s3.secret_access_key') || null,
      region: config.get('aws.s3.region')
    })

    const bucketPath = fileName
    const s3Bucket = new AWS.S3({ params: { Bucket: bucketName } })

    // Uploading the file to S3
    const storedStreamPath = await s3FileUpload(s3Bucket, bucketPath, file, bucketName)

    if (storedStreamPath) {
      const updated = await LiveStreamModel.update(
        {
          streamImageUrl: storedStreamPath?.Location
        },
        {
          where: {
            userId: userId
          },
          transaction: sequelizeTransaction
        }
      )

      return {
        message: 'Image uploaded successfully',
        uploaded: updated[0] === 1,
        location: storedStreamPath.Location
      }
    } else {
      return this.addError('FileUploadFailedErrorType', 'File upload failed')
    }
  }
}
