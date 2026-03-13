import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { setData } from '../../helpers/redis.helpers'

const HEARTBEAT_TTL = 300 // 5 minutes in seconds

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' }
  },
  required: ['meetingId']
}

const constraints = ajv.compile(schema)

export default class GuestStreamHeartbeatService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { meetingId } = this.args
    await setData(`guest-stream:alive:${meetingId}`, '1', HEARTBEAT_TTL)
    return { message: 'Heartbeat received' }
  }
}
