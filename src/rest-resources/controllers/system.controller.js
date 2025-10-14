import { sendResponse } from '../../helpers/response.helpers'
import GetTotalBets from '../../services/system/getTotalBets.service'
import GetAllCmsService from '../../services/system/getAllCms.service'
import GetBannersService from '../../services/system/getBanners.service'
import GetAllCurrencyService from '../../services/system/getAllCurrency.service'
import GetGameDetailsService from '../../services/system/getGameDetails.service'
import GetGameSettingsService from '../../services/system/getGameSettings.service'
import GetTotalWinningAmount from '../../services/system/getTotalWinningAmount.service'
import IncreaseAffiliateCountService from '../../services/system/increaseAffiliateCount.service'
import AddFavoriteGameService from '../../services/system/addFavouriteGames'
import GetAllCasinoTransactionsService from '../../services/system/getCasinoGameTransaction.service'
import RemoveFavoriteGameService from '../../services/system/removeFavouriteGame.service'
import GetFavoriteGameService from '../../services/system/getAllFavouriteGame.service'
import GetHighRollerBetsService from '../../services/system/getHighRollerBets.service'
import GetMyBetsService from '../../services/system/getMyBets.service'
import GetAllBetsService from '../../services/system/getAllBets.service'
import GetAllGameImageService from '../../services/system/getAllGameImage.service'
import GetAllWonderGirlsService from '../../services/system/getAllWonderGirls.service'
import GetCasinoGamesService from '../../services/system/getAllCasinoGames.service'
import GetAllCasinoGamesCategoriesService from '../../services/system/getAllCasinoGamesCategories.service'
import AddCustomFavoriteGameService from '../../services/system/addCustomFavouriteGames'
import RemoveCustomFavoriteGameService from '../../services/system/removeCustomFavouriteGame.service'
import GetRecentPlayedGameService from '../../services/system/getAllRecentPlayedGame.service'
import GetAllProvidersService from '../../services/system/getAllProviders.service'
import GetListOfHostService from '../../services/system/getListOfHost.service'
import GetAnnouncementService from '../../services/system/getAnnouncement.service'
import GetWinnersService from '../../services/system/getWinners.service'
import GetLeaderboardByGameService from '../../services/system/GetLeaderboardByGameSevice.service'
// GetRecentPlayedGameService

/**
 * System Controller for handling all the request of /system path
 *
 * @export
 * @class SystemController
 */
export default class SystemController {
  /**
   * Controller method to handle the request for fetch Banner of tenant
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SystemController
   */
  static async getBanners (req, res, next) {
    try {
      const { result, successful, errors } = await GetBannersService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for fetch enabled games of a tenant
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SystemController
   */
  static async getGameSettings (req, res, next) {
    try {
      const { result, successful, errors } = await GetGameSettingsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for fetch all the currencies
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SystemController
   */
  static async getAllCurrency (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllCurrencyService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to handle the request for fetch all the Games
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SystemController
   */
  static async getGameDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetGameDetailsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  //
  /**
   * Controller method to handle the request for update click count on affiliate stats
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SystemController
   */
  static async increaseAffiliateCount (req, res, next) {
    try {
      const { result, successful, errors } = await IncreaseAffiliateCountService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
  * Controller method to get system total winning amount
  *
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof SystemController
  */
  static async getTotalWinningAmount (req, res, next) {
    try {
      const { result, successful, errors } = await GetTotalWinningAmount.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
  * Controller method to get system total bets
  *
  * @static
  * @param {object} req - object contains all the request params sent from the client
  * @param {object} res - object contains all the response params sent to the client
  * @param {function} next - function to execute next middleware
  * @memberof SystemController
  */
  static async getTotalBets (req, res, next) {
    try {
      const { result, successful, errors } = await GetTotalBets.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get all cms
*
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getAllCms (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllCmsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to list all casino transaction
*
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getAllCasinoTransaction (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllCasinoTransactionsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to add Favourite Games
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async addFavoriteGame (req, res, next) {
    try {
      const { result, successful, errors } = await AddFavoriteGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to remove Favourite Games
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async removeFavoriteGame (req, res, next) {
    try {
      const { result, successful, errors } = await RemoveFavoriteGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get all Favourite Games
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getFavoriteGame (req, res, next) {
    try {
      const { result, successful, errors } = await GetFavoriteGameService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get all custom game bets
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getAllBets (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get authenticated user custom game bets
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getMyBets (req, res, next) {
    try {
      const { result, successful, errors } = await GetMyBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get custom game top bets
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getTopBets (req, res, next) {
    try {
      const { result, successful, errors } = await GetHighRollerBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to handle the request for /list-game-images
*
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getAllGameImages (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllGameImageService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to handle the request for /list-wonder-girls
*
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getAllWonderGirls (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllWonderGirlsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for fetch all the Casino Games
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof SystemController
 */
  static async getCasinoGameDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetCasinoGamesService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for fetch all the Casino Games categories
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof SystemController
 */
  static async getCasinocategories (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllCasinoGamesCategoriesService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to add custom Favourite Games
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async addCustomFavoriteGame (req, res, next) {
    try {
      const { result, successful, errors } = await AddCustomFavoriteGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to remove custom Favourite Games
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async removeCustomFavoriteGame (req, res, next) {
    try {
      const { result, successful, errors } = await RemoveCustomFavoriteGameService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get all Favourite Games
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getRecentPlayedGame (req, res, next) {
    try {
      const { result, successful, errors } = await GetRecentPlayedGameService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for fetch all the Casino providers
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof SystemController
 */
  static async getProvidersList (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllProvidersService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to list the host of atomic roulette.
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof SystemController
 */

  static async getListOfHost (req, res, next) {
    try {
      const { result, successful, errors } = await GetListOfHostService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
 * Controller method to handle the request for fetch all the Casino providers
 *
 * @static
 * @param {object} req - object contains all the request params sent from the client
 * @param {object} res - object contains all the response params sent to the client
 * @param {function} next - function to execute next middleware
 * @memberof SystemController
 */
  static async getAnnouncement (req, res, next) {
    try {
      const { result, successful, errors } = await GetAnnouncementService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
* Controller method to get Winners list
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/
  static async getWinners (req, res, next) {
    try {
      const { result, successful, errors } = await GetWinnersService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      console.log(error, '===================')

      next(error)
    }
  }

  /**
* Controller method to get Winners list
* @static
* @param {object} req - object contains all the request params sent from the client
* @param {object} res - object contains all the response params sent to the client
* @param {function} next - function to execute next middleware
* @memberof SystemController
*/

  static async getLeaderboardByGame (req, res, next) {
    try {
      const { result, successful, errors } = await GetLeaderboardByGameService.execute(
        req.query, // args now include gameId
        req.context
      )
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
