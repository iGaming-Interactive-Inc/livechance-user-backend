import axios from 'axios'
import config from '../../configs/app.config'
import sendSlackNotification from './slackNotifier.service'
// import db from '../../db/models'
// Your BetterStack API Key for incidents
const BETTERSTACK_UPTIME_API_KEY = config.get('betterstack.betterstack_api_key')
// The API endpoint to create incidents
const INCIDENT_API_URL = 'https://uptime.betterstack.com/api/v3/incidents'

/**
 * Creates an incident in BetterStack Uptime when there's a critical error.
 */
export default async function createIncident () {
  // const { CrmTemplate } = db
  try {
    // Define the incident payload
    const payload = {
      name: 'Critical: 500 Internal Server Error', // Customize the name based on the error context
      description: 'Multiple 500 errors detected in the application.', // Customize the description based on the error
      email: 'a@livechancecasino.com', // Can be 'identified', 'resolved', etc.
      summary: 'error due to 500',
      requester_email: 'jack@livechance.com'
    }

    // Send the request to create the incident
    const response = await axios.post(INCIDENT_API_URL, payload, {
      headers: {
        Authorization: `Bearer ${BETTERSTACK_UPTIME_API_KEY}`,
        'Content-Type': 'application/json'
      }
    })

    // Log the successful creation of the incident
    console.log(response.data, 'data---')
    await sendSlackNotification(`🚨 *Incident Created!* 🚨 \n*Name:* ${payload.name}\n*Summary:* ${payload.summary}\n*Description:* ${payload.description}`, 'live_log')
  } catch (error) {
    console.log('insidecatch--')
    // If the request fails, log the error
    console.log(error, 'error-')
    if (error.response) {
      console.error('Error response from BetterStack:', error.response.data)
    } else {
      console.error('Error occurred while creating incident:', error.message)
    }
  }
}
