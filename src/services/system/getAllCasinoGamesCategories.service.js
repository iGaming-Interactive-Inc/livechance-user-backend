import ServiceBase from '../../libs/serviceBase'

/**
 * Provides service to show all casino games Category
 * @export
 * @class GetAllCasinoCategoryService
 * @extends {ServiceBase}
 */
export default class GetAllCasinoCategoryService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        GameCategory: GameCategoryModel,
        CasinoGame: CasinoGameModel
      },
      sequelizeTransaction,
      sequelize
    } = this.context

    const casinoCategory = await GameCategoryModel.findAll({
      where: { status: true },
      attributes: ['gameCategory', 'status', 'image', 'isVisible', 'sortOrder'],
      include: {
        model: CasinoGameModel,
        as: 'casinoGame',
        attributes: [],
        required: true
      },
      group: [sequelize.col('GameCategory.id')],
      order: [
        ['sortOrder', 'ASC']
      ],
      transaction: sequelizeTransaction
    })
    return { count: casinoCategory.length, rows: casinoCategory }
  }
}
