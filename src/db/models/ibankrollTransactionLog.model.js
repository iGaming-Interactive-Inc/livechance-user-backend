'use strict'

export default (sequelize, DataTypes) => {
  const IBankrollTransactionLog = sequelize.define('IBankrollTransactionLog', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    kafkaTopic: {
      type: DataTypes.STRING,
      allowNull: true
    },
    kafkaKey: {
      type: DataTypes.STRING,
      allowNull: true
    },
    payload: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    transactionId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    messageId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    currency: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true
    },
    type: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionUnixTimestamp: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    processedAmount: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    processedCurrency: {
      type: DataTypes.STRING,
      allowNull: true
    },
    paymentMethod: {
      type: DataTypes.STRING,
      allowNull: true
    },
    paymentProvider: {
      type: DataTypes.STRING,
      allowNull: true
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    whitelisted: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'ibankroll_transaction_logs',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'index_ibankroll_transaction_logs_on_user_id',
        fields: [{ name: 'user_id' }]
      },
      {
        name: 'index_ibankroll_transaction_logs_on_transaction_id',
        fields: [{ name: 'transaction_id' }]
      },
      {
        name: 'index_ibankroll_transaction_logs_on_status',
        fields: [{ name: 'status' }]
      },
      {
        name: 'index_ibankroll_transaction_logs_on_type',
        fields: [{ name: 'type' }]
      },
      {
        name: 'index_ibankroll_transaction_logs_on_currency',
        fields: [{ name: 'currency' }]
      },
      {
        name: 'index_ibankroll_transaction_logs_on_created_at',
        fields: [{ name: 'created_at' }]
      }
    ]
  })

  return IBankrollTransactionLog
}
