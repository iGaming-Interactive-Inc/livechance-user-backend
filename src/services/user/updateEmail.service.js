import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {},
  required: []
}

const constraints = ajv.compile(schema)

/**
 * Provides service to update the email address of the user
 * @export
 * @class UpdateEmailService
 * @extends {ServiceBase}
 */
export default class UpdateEmailService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    return { message: 'In Progress' }
  }
}
