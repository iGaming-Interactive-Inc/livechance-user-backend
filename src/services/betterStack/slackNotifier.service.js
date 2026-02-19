import axios from 'axios'
import config from '../../configs/app.config'

/**
 * Sends a notification to Slack using a selected Slack webhook
 *
 * @param {string} message - The message to send
 * @param {"purchase" | "activity" | "general" | "reporting"} type - Select which Slack webhook to use
 */
export default async function sendSlackNotification (message, type = 'general') {
  try {
    const WEBHOOKS = {
      general: config.get('betterstack.betterstack_slack_general_url'),
      live_log: config.get('betterstack.betterstack_slack_live_log_url'),
      purchase: config.get('betterstack.betterstack_slack_purchase_hook_url'),
      activity: config.get('betterstack.betterstack_slack_game_activity_hook_url'),
      reporting: config.get('betterstack.betterstack_slack_reporting_hook_url')
    }

    const webhookUrl = WEBHOOKS[type]

    if (!webhookUrl) {
      throw new Error(`Slack webhook URL not found for type: ${type}`)
    }

    const payload = { text: message }

    await axios.post(webhookUrl, payload, {
      headers: { 'Content-Type': 'application/json' }
    })

    console.log(`Slack notification sent successfully [${type}]`)
  } catch (error) {
    console.error(
      'Error sending Slack notification:',
      error.response ? error.response.data : error.message
    )
  }
}
