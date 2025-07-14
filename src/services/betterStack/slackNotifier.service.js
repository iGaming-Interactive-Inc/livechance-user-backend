import axios from 'axios'
import config from '../../configs/app.config'

const SLACK_WEBHOOK_URL = config.get('betterstack.betterstack_slack_hook_url') // Store the webhook URL in config
console.log(SLACK_WEBHOOK_URL, 'slack--')
/**
 * Sends a notification to Slack
 * @param {string} message - The message to send
 */
export default async function sendSlackNotification (message) {
  try {
    const payload = { text: message }

    await axios.post(SLACK_WEBHOOK_URL, payload, {
      headers: { 'Content-Type': 'application/json' }
    })

    console.log('Slack notification sent successfully')
  } catch (error) {
    console.error('Error sending Slack notification:', error.response ? error.response.data : error.message)
  }
}
