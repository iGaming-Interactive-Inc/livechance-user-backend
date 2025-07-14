import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    isLiveStreamingActive: { type: 'boolean' }
  },
  additionalProperties: false,
  anyOf: [
    { required: ['isLiveStreamingActive'] }
  ]
}

const constraints = ajv.compile(schema)

export default class EnableHostLiveStreamingService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { User: UserModel },
      sequelizeTransaction,
      auth
    } = this.context

    const { isLiveStreamingActive } = this.args

    try {
      console.log(auth, 'authId--')
      const user = await UserModel.findOne({
        where: { id: auth.id },
        transaction: sequelizeTransaction
      })

      if (!user) {
        return this.addError('NotFoundError', 'User not found')
      }

      const updateData = {}

      if (typeof isLiveStreamingActive === 'boolean') {
        updateData.isLiveStreamingActive = isLiveStreamingActive
      }

      await user.update(updateData, { transaction: sequelizeTransaction })

      return {
        message: 'Live Streaming From User Side Enabled successfully',
        data: {
          userId: user.id,
          ...updateData
        }
      }
    } catch (err) {
      console.error('LiveStream Enabled service Error:', err)
      return this.addError('InternalServerError', 'Something went wrong while updating LiveStream settings')
    }
  }
}
