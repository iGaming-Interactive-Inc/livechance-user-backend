import crashGameNamespace from './crashGame.namespace'
import demoNamespace from './demo.namespace'
import walletNamespace from './wallet.namespace'
import blackJackNamespace from './blackJack.namespace'
import roulleteNamespace from './roullete.namespace'
import announcementNamespace from './announcement.namespace'
import diceNamespace from './dice.namespace'
import liveChatNamespace from './liveChat.namespace'
import bonusNamespace from './bonus.namespace'
import wageringNamespace from './wagering.namespace'
import atomicRouletteNamespace from './atomicRoulette.namespace'
import hostWalletNamespace from './hostWallet.namespace'
import liveWinNamespace from './liveWin.namespace'
import leaderboardByGameNamespace from './leaderboardByGame.namespace'
import betBehindNamespace from './betBehind.namespace'

export default function (io) {
  crashGameNamespace(io)
  demoNamespace(io)
  walletNamespace(io)
  blackJackNamespace(io)
  roulleteNamespace(io)
  diceNamespace(io)
  announcementNamespace(io)
  bonusNamespace(io)
  wageringNamespace(io)
  liveChatNamespace(io)
  atomicRouletteNamespace(io)
  hostWalletNamespace(io)
  liveWinNamespace(io)
  leaderboardByGameNamespace(io)
  betBehindNamespace(io)
}
