import ajv from '../../../libs/ajv'
import { MAX_CHAT_CHARACTERS, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import LiveChatsEmitter from '../../../socket-resources/emitters/chat.emitters'
import { getCachedData, setData } from '../../../helpers/redis.helpers'

// Helper: mask a word (e.g., sex -> s**)
function maskWord(w) {
  return w[0] + '*'.repeat(Math.max(0, w.length - 1))
}

const schema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    liveStreamId: { type: 'string' },
    isPrivate: { type: 'boolean' },
    userId: { type: 'string' }
  },
  required: ['message', 'liveStreamId', 'userId']
}

const constraints = ajv.compile(schema)

/**
 * it provides service of chatting for a user
 * @export
 * @class Chat service
 * @extends {ServiceBase}
 */
export default class UserChatService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Chat: UserChatModel,
        User: UserModel,
        LiveStreamMetadata: LiveStreamModel,
        RestrictedWord
      },
      sequelizeTransaction
    } = this.context
    const { message, liveStreamId, userId } = this.args
    if (message.length > MAX_CHAT_CHARACTERS) { return this.addError('ExceedChatLengthErrorType') }

    const liveStreamExist = await LiveStreamModel.count({
      where: { meetingId: liveStreamId },
      transaction: sequelizeTransaction
    })
    if (!liveStreamExist) return this.addError('LiveStreamNotFoundErrorType')

    // Moderation: fetch restricted words with Redis caching
    const cachedWords = await getCachedData('system:restrictedWords')
    let wordList
    if (cachedWords) {
      wordList = JSON.parse(cachedWords)
    } else {
      const restrictedWords = await RestrictedWord.findAll({ attributes: ['word'] })
      wordList = restrictedWords.map(w => w.word.toLowerCase())
      await setData('system:restrictedWords', JSON.stringify(wordList), 300) // Cache for 5 minutes
    }

    // Moderation logic
    let maskedMessage = message
    let foundRestricted = false
    let allWordsRestricted = true
    for (const word of wordList) {
      const regex = new RegExp(`\\b${word}\\b`, 'gi')
      if (regex.test(maskedMessage)) {
        foundRestricted = true
        maskedMessage = maskedMessage.replace(regex, maskWord(word))
      }
      // If any word in message is not restricted, allWordsRestricted = false
      if (message.toLowerCase().split(/\s+/).some(mw => mw === word) === false) {
        allWordsRestricted = false
      }
    }

    // If the entire message is offensive, block and notify
    if (foundRestricted && allWordsRestricted) {
      return { blocked: true, message: 'Your message violates platform policy and was not sent.' }
    }

    // If partially restricted, store masked message
    const userDetails = await UserModel.findOne({
      where: { id: userId },
      attributes: ['userName', 'profileImageUrl'],
      raw: true
    })
    const createChat = {
      actioneeId: userId,
      message: maskedMessage,
      userId: userId || null,
      isPrivate: false,
      liveStreamId,
      actioneeType: USER_TYPES.USER
    }
    const userChat = await UserChatModel.create(createChat, { transaction: sequelizeTransaction })

    LiveChatsEmitter.emitLiveChats({
      user: {
        userName: userDetails.userName,
        profileImageUrl: userDetails.profileImageUrl
      },
      id: userChat.id,
      message: maskedMessage,
      userId,
      meetingId: liveStreamId,
      createdAt: new Date()
    })
    return { message: 'Message sent successfully', data: userChat.toJSON() }
  }
}
