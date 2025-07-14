import ServiceBase from '../../libs/serviceBase'

export default class GetRatingInfoService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Rating: RatingModel
      },
      sequelizeTransaction
    } = this.context

    const ratingDetails = await RatingModel.findAll({
      transaction: sequelizeTransaction
    })
    if (!ratingDetails) return this.addError('RatingNotFound')

    return { result: ratingDetails }
  }
}
