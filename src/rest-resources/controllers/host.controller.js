import { sendResponse } from '../../helpers/response.helpers'
import CreateHostService from '../../services/host/createHost.service'
import GetHostDetailsService from '../../services/host/getHostDetails.service'
import GetTotalTipService from '../../services/host/getTotalTip.service'
import HostLoginService from '../../services/host/login.service'
import HostLogoutService from '../../services/host/logout.service'
import UpdateHostDetailsService from '../../services/host/updateHostDetails.service'
import PublishLiveStreamService from '../../services/host/publishLiveStream.service'
import EndLiveStreamService from '../../services/host/endLiveStream.service'
import HostChatService from '../../services/host/hostChat.service'
import GetAllChatService from '../../services/host/getAllChat.service'
import GetHostTipTransactionService from '../../services/host/getHostTipTransaction.service'
import AtomicRouletteGetMyBetsService from '../../services/game/atomicRoulette/atomicRouletteGetMyBets.service'
import DeleteLiveStreamService from '../../services/host/getAllDeletedLiveStream.service'
export default class HostController {
  static async createHost (req, res, next) {
    try {
      const { result, successful, errors } = await CreateHostService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async loginHost (req, res, next) {
    try {
      const { result, successful, errors } = await HostLoginService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getHostDetails (req, res, next) {
    try {
      const { result, successful, errors } = await GetHostDetailsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getTotalTip (req, res, next) {
    try {
      const { result, successful, errors } = await GetTotalTipService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async updateHostDetails (req, res, next) {
    try {
      const { result, successful, errors } = await UpdateHostDetailsService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async publishLiveStream (req, res, next) {
    try {
      const { result, successful, errors } = await PublishLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async logoutHost (req, res, next) {
    try {
      const { result, successful, errors } = await HostLogoutService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async endLiveStream (req, res, next) {
    try {
      const { result, successful, errors } = await EndLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async createChat (req, res, next) {
    try {
      const { result, successful, errors } = await HostChatService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getAllChat (req, res, next) {
    try {
      const { result, successful, errors } = await GetAllChatService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async getHostTipTransaction (req, res, next) {
    try {
      const { result, successful, errors } = await GetHostTipTransactionService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async myBets (req, res, next) {
    try {
      const { result, successful, errors } = await AtomicRouletteGetMyBetsService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  static async deleteLiveStream (req, res, next) {
    try {
      const { result, successful, errors } = await DeleteLiveStreamService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
