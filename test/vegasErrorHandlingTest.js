/**
 * Simple test to verify Vegas error handling works
 */

import { VegasSoftwareController } from '../src/rest-resources/controllers/vegasSoftware.controller.js'
import { findVegasErrorTypeByCode } from '../src/libs/vegasSoftwareErrorTypes.js'

// Mock response object
const mockRes = {
  status: (code) => ({
    json: (data) => {
      console.log(`Response: Status ${code}`, data)
      return data
    }
  })
}

// Test error mapping
console.log('Testing error mapping...')

const testErrorTypes = [
  'VegasInvalidHash',
  'VegasInvalidSession', 
  'VegasInvalidAccount',
  'VegasGameNotFound',
  'VegasInsufficientBalance',
  'VegasAlreadyRefunded',
  'VegasUnknownTransaction'
]

testErrorTypes.forEach(errorType => {
  const code = VegasSoftwareController.mapErrorTypeToVegasCode(errorType)
  console.log(`${errorType} -> ${code}`)
})

// Test error handling with mock service result
console.log('\nTesting error handling...')

// Mock service result that simulates ServiceBase.execute() return
const mockServiceResult = {
  constructor: { name: 'VegasRefundCallbackService' },
  successful: false,
  result: null,
  errors: {
    'VegasRefundCallbackService': {
      'VegasInvalidHash': 'Vegas Invalid Hash Hash validation failed'
    }
  }
}

console.log('Mock service result:', mockServiceResult)
VegasSoftwareController.handleVegasErrors(mockRes, mockServiceResult, 400)

// Test with different error
const mockServiceResult2 = {
  constructor: { name: 'VegasDebitCallbackService' },
  successful: false,
  result: null,
  errors: {
    'VegasDebitCallbackService': {
      'VegasInsufficientBalance': 'Vegas Insufficient Balance Insufficient balance'
    }
  }
}

console.log('\nMock service result 2:', mockServiceResult2)
VegasSoftwareController.handleVegasErrors(mockRes, mockServiceResult2, 400)

// Test with existing transaction error
const mockServiceResult3 = {
  constructor: { name: 'VegasDebitCallbackService' },
  successful: false,
  result: null,
  errors: {
    'VegasDebitCallbackService': {
      'VegasUnknownTransaction': 'Vegas Unknown Transaction Transaction already exists'
    }
  }
}

console.log('\nMock service result 3 (existing transaction):', mockServiceResult3)
VegasSoftwareController.handleVegasErrors(mockRes, mockServiceResult3, 400)

// Test with refund already exists error
const mockServiceResult4 = {
  constructor: { name: 'VegasRefundCallbackService' },
  successful: false,
  result: null,
  errors: {
    'VegasRefundCallbackService': {
      'VegasAlreadyRefunded': 'Vegas Already Refunded Refund transaction already exists'
    }
  }
}

console.log('\nMock service result 4 (refund already exists):', mockServiceResult4)
VegasSoftwareController.handleVegasErrors(mockRes, mockServiceResult4, 400)

console.log('\nTest completed!')
