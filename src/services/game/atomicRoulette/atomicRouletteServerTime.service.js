import ServiceBase from '../../../libs/serviceBase'

export default class GetServerTimeService extends ServiceBase {
  async run () {
    const utcTime = new Date().toISOString()
    console.log(utcTime)

    return { result: utcTime }
  }
}
